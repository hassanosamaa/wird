package expo.modules.adhanalarm

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.os.SystemClock
import android.content.pm.ServiceInfo
import android.media.AudioAttributes
import android.media.AudioFocusRequest
import android.media.AudioManager
import android.media.MediaPlayer
import android.media.VolumeProvider
import android.media.session.MediaSession
import android.media.session.PlaybackState
import android.net.Uri
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.os.PowerManager
import androidx.core.app.NotificationCompat
import androidx.core.app.ServiceCompat

/**
 * Plays the adhan or the qiyam recording to its end.
 *
 * A notification's own sound is cut short by the first button press; a
 * recording played by a foreground service is not. It stops when it finishes,
 * when "إيقاف" on its notification is pressed, or at a press of the power
 * button; the volume buttons make it louder or softer.
 */
class AdhanService : Service() {
  private var player: MediaPlayer? = null

  /** Listens for the power and volume buttons while any sound plays. */
  private var buttons: BroadcastReceiver? = null
  /** Presses before this moment are the phone waking for the adhan itself, not the reader. */
  private var armAt = 0L

  /** The stream this sound plays on, which the volume buttons move. */
  private var keysStream = AudioManager.STREAM_ALARM
  /** The alarm level this service last set itself, so its own change is not taken for a press. */
  private var ownVolume: Int? = null
  /** Streams being put back after a press moved them instead of ours, and the value they go back to. */
  private val puttingBack = HashMap<Int, Int>()
  /** Set once the reader moves the volume: from then on the level is theirs. */
  private var readerTookVolume = false

  /** Takes the volume buttons while the sound plays, so they move its loudness and nothing else. */
  private var session: MediaSession? = null

  /**
   * The buttons, for every sound — the adhan, Fajr, the iqama, the qiyam,
   * a dhikr:
   *   power (the screen going on or off) — stops it;
   *   volume up and down — louder and softer, as the reader would expect.
   */
  private fun listenForButtons() {
    if (buttons != null) return
    armAt = SystemClock.elapsedRealtime() + ARM_DELAY_MS
    val receiver = object : BroadcastReceiver() {
      override fun onReceive(context: Context?, intent: Intent?) {
        when (intent?.action) {
          Intent.ACTION_SCREEN_ON, Intent.ACTION_SCREEN_OFF -> {
            if (SystemClock.elapsedRealtime() < armAt) return
            silencedByReader()
            finish()
          }
          VOLUME_CHANGED -> onVolumeChanged(intent)
        }
      }
    }
    val filter = IntentFilter().apply {
      addAction(Intent.ACTION_SCREEN_ON)
      addAction(Intent.ACTION_SCREEN_OFF)
      // Sent by the system when a volume button moves any stream.
      addAction(VOLUME_CHANGED)
    }
    try {
      if (Build.VERSION.SDK_INT >= 33) registerReceiver(receiver, filter, Context.RECEIVER_EXPORTED)
      else registerReceiver(receiver, filter)
      buttons = receiver
    } catch (_: Exception) {}
    takeVolumeKeys()
  }

  /**
   * A volume press that reached a stream rather than our session. On our
   * own stream it is simply the reader's level now. On another (the ringer,
   * the media) it is moved back and the same step is taken on ours, so the
   * button moves the sound that is playing.
   */
  private fun onVolumeChanged(intent: Intent) {
    val type = intent.getIntExtra(EXTRA_VOLUME_STREAM_TYPE, -1)
    val now = intent.getIntExtra(EXTRA_VOLUME_STREAM_VALUE, -1)
    val was = intent.getIntExtra(EXTRA_PREV_VOLUME_STREAM_VALUE, -1)
    if (type < 0 || now < 0) return
    if (type == keysStream) {
      if (now == ownVolume) return
      // In the first moments a change here is the phone pushing the alarm
      // back as it starts, not the reader: the hold answers it. After that it
      // is the buttons — the session sends them straight to this stream —
      // and the level is the reader's from then on, so the hold lets go and
      // does not undo the press.
      if (SystemClock.elapsedRealtime() < armAt) return
      ownVolume = now
      readerOwnsVolume()
      return
    }
    puttingBack[type]?.let { back ->
      if (now == back) { puttingBack.remove(type); return }
    }
    if (was < 0 || was == now) return
    try {
      val audio = getSystemService(Context.AUDIO_SERVICE) as AudioManager
      puttingBack[type] = was
      audio.setStreamVolume(type, was, 0)
      stepVolume(if (now > was) AudioManager.ADJUST_RAISE else AudioManager.ADJUST_LOWER)
    } catch (_: Exception) {}
  }

  /** One step up or down on the sound's own stream. */
  private fun stepVolume(direction: Int) {
    try {
      val audio = getSystemService(Context.AUDIO_SERVICE) as AudioManager
      readerOwnsVolume()
      audio.adjustStreamVolume(keysStream, direction, AudioManager.FLAG_SHOW_UI)
      ownVolume = audio.getStreamVolume(keysStream)
      volumeProvider?.currentVolume = audio.getStreamVolume(keysStream)
    } catch (_: Exception) {}
  }

  /** The reader has the volume now: the level is no longer held, and the player plays at full on the stream. */
  private fun readerOwnsVolume() {
    if (readerTookVolume) return
    readerTookVolume = true
    stopHolding()
    try { player?.setVolume(1f, 1f) } catch (_: Exception) {}
  }

  private var volumeProvider: VolumeProvider? = null

  /**
   * A media session playing for as long as the sound does, on the sound's
   * own stream: the system sends the volume buttons to it — with the screen
   * on or off — and moves that stream, the alarm's for the adhan.
   *
   * Local, not remote. It used to be a remote session with a volume of its
   * own, but from Android 12 the system no longer hands the volume buttons to
   * a remote session at all, so on most phones they did nothing while the
   * adhan played; only the power button worked. A local session on the
   * alarm's usage is one the system steers the buttons to on every version.
   */
  private fun takeVolumeKeys() {
    if (session != null) return
    try {
      val usage = if (keysStream == AudioManager.STREAM_ALARM) AudioAttributes.USAGE_ALARM
        else AudioAttributes.USAGE_MEDIA
      session = MediaSession(this, "adhan").apply {
        setPlaybackToLocal(AudioAttributes.Builder().setUsage(usage).build())
        setPlaybackState(
          PlaybackState.Builder()
            .setState(PlaybackState.STATE_PLAYING, 0, 1f)
            .setActions(PlaybackState.ACTION_STOP)
            .build()
        )
        isActive = true
      }
    } catch (_: Exception) {
      session = null
      volumeProvider = null
    }
  }

  private fun stopListening() {
    session?.let {
      try { it.isActive = false; it.release() } catch (_: Exception) {}
    }
    session = null
    volumeProvider = null
    puttingBack.clear()
    val r = buttons ?: return
    buttons = null
    try { unregisterReceiver(r) } catch (_: Exception) {}
  }

  override fun onBind(intent: Intent?): IBinder? = null

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    if (intent?.action == ACTION_STOP) {
      silencedByReader()
      finish()
      return START_NOT_STICKY
    }
    val sound = intent?.getStringExtra(EXTRA_SOUND)
    val title = intent?.getStringExtra(EXTRA_TITLE) ?: ""
    val body = intent?.getStringExtra(EXTRA_BODY) ?: ""
    if (sound == null) {
      finish()
      return START_NOT_STICKY
    }

    val type = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
      ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK
    } else {
      0
    }
    stopListening()
    readerTookVolume = false
    ownVolume = null
    callPlaying = intent.getBooleanExtra(EXTRA_CALL, false)
    ServiceCompat.startForeground(this, NOTIFICATION_ID, notification(title, body), type)
    adhanPlaying = intent.getBooleanExtra(EXTRA_ADHAN, false)
    if (adhanPlaying) {
      adhanSilenced = false
      silenceOthers()
    }
    play(sound)
    // Every sound, soft or not: power stops it, the volume buttons move it.
    if (player != null) listenForButtons()
    return START_NOT_STICKY
  }

  /** What is sounding is an adhan (or its dua), not a reminder. */
  private var adhanPlaying = false

  /** Stopped by a button rather than by reaching its end: its dua is let go too (AlarmReceiver). */
  private fun silencedByReader() {
    if (adhanPlaying) adhanSilenced = true
  }

  /** Held while an adhan sounds, so nothing else plays under it. */
  private var focus: AudioFocusRequest? = null
  private val focusListener = AudioManager.OnAudioFocusChangeListener { }

  /**
   * Pauses whatever is playing — the radio, a recitation, a video, another
   * app — as the adhan starts. Asked for a while only: letting go of it at
   * the end (releaseFocus) is what tells each player to carry on from its
   * place. Refused (during a call), the adhan sounds anyway.
   */
  @Suppress("DEPRECATION")
  private fun silenceOthers() {
    try {
      val audio = getSystemService(Context.AUDIO_SERVICE) as AudioManager
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
        val request = focus ?: AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN_TRANSIENT)
          .setAudioAttributes(
            AudioAttributes.Builder()
              .setUsage(AudioAttributes.USAGE_ALARM)
              .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
              .build()
          )
          .setOnAudioFocusChangeListener(focusListener)
          .build()
        focus = request
        audio.requestAudioFocus(request)
      } else {
        audio.requestAudioFocus(focusListener, AudioManager.STREAM_ALARM, AudioManager.AUDIOFOCUS_GAIN_TRANSIENT)
      }
    } catch (_: Exception) {}
  }

  @Suppress("DEPRECATION")
  private fun releaseFocus() {
    try {
      val audio = getSystemService(Context.AUDIO_SERVICE) as AudioManager
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
        focus?.let { audio.abandonAudioFocusRequest(it) }
        focus = null
      } else {
        audio.abandonAudioFocus(focusListener)
      }
    } catch (_: Exception) {}
  }

  private fun play(sound: String) {
    releasePlayer()
    // Whatever an earlier sound raised goes back first, so its level is not lost.
    restoreMediaVolume()
    // A downloaded recitation (a file:// URI) rather than a bundled sound.
    if (sound.startsWith("file:") || sound.startsWith("/")) {
      playFile(sound)
      return
    }
    // "qiyam_alarm@0.5": a bundled sound at half the alarm volume. Without a
    // level it rings at the loudest, as the adhan always does.
    val at = sound.lastIndexOf('@')
    val name = if (at > 0) sound.substring(0, at) else sound
    val level = if (at > 0) sound.substring(at + 1).toFloatOrNull()?.coerceIn(0.05f, 1f) ?: 1f else 1f
    val resId = resources.getIdentifier(name, "raw", packageName)
    if (resId == 0) {
      finish()
      return
    }
    // The adhan and the qiyam: on the alarm stream at the level asked for —
    // the loudest unless the reader turned it down — whatever the slider was
    // left at; put back when they end.
    keysStream = AudioManager.STREAM_ALARM
    setTo(AudioManager.STREAM_ALARM, level)
    try {
      val afd = resources.openRawResourceFd(resId)
      player = MediaPlayer().apply {
        setAudioAttributes(
          AudioAttributes.Builder()
            .setUsage(AudioAttributes.USAGE_ALARM)
            .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
            .build()
        )
        setWakeMode(this@AdhanService, PowerManager.PARTIAL_WAKE_LOCK)
        setDataSource(afd.fileDescriptor, afd.startOffset, afd.length)
        afd.close()
        setOnCompletionListener { finish() }
        setOnErrorListener { _, _, _ -> finish(); true }
        prepare()
        start()
      }
      holdLevel(level)
    } catch (e: Exception) {
      finish()
    }
  }

  private val handler = Handler(Looper.getMainLooper())
  private var holding: Runnable? = null

  /**
   * Keeps the sound at the reader's level, whatever the phone does.
   *
   * Some phones refuse to move the alarm volume (in Do Not Disturb or sleep
   * mode, which is when Fajr comes) and some put it back a moment after an
   * alarm starts. So the level is set again for the first seconds of the
   * sound, and whatever the stream still stands above the level asked for is
   * taken off the player itself: the reader hears their level either way.
   */
  private fun holdLevel(level: Float) {
    if (level >= 1f) return
    stopHolding()
    var left = HOLD_CHECKS
    val check = object : Runnable {
      override fun run() {
        val p = player ?: return
        // The reader moved the volume: theirs from here on.
        if (readerTookVolume) return
        try {
          val audio = getSystemService(Context.AUDIO_SERVICE) as AudioManager
          val stream = AudioManager.STREAM_ALARM
          val max = audio.getStreamMaxVolume(stream).coerceAtLeast(1)
          val target = maxOf(1, Math.round(max * level))
          if (audio.getStreamVolume(stream) != target) {
            // Remembered once: the level to put back is the reader's own, not ours.
            if (restoreStream == null) {
              restoreStream = stream
              restoreVolume = audio.getStreamVolume(stream)
            }
            ownVolume = target
            try { audio.setStreamVolume(stream, target, 0) } catch (_: Exception) {}
          }
          val now = audio.getStreamVolume(stream).toFloat() / max
          // Above the level (refused, or the lowest step is still too loud): the player makes up the rest.
          val gain = if (now > level && now > 0f) (level / now).coerceIn(0.05f, 1f) else 1f
          p.setVolume(gain, gain)
        } catch (_: Exception) {}
        if (--left > 0) handler.postDelayed(this, HOLD_EVERY_MS) else holding = null
      }
    }
    holding = check
    check.run()
  }

  private fun stopHolding() {
    holding?.let { handler.removeCallbacks(it) }
    holding = null
  }

  /**
   * The morning recitation: a downloaded file, on the media stream rather
   * than the alarm's, and quiet — the phone's own volume, turned down.
   *
   * The media stream is not muted by silent mode, but its own slider can be
   * at zero; then it is raised to a low step for as long as the recitation
   * plays, and put back where it was afterwards.
   */
  private fun playFile(sound: String) {
    // "file:///…/001.mp3@0.6": a downloaded recitation on the ALARM stream at
    // that level, heard like the adhan even on silent. Without a level it is
    // the old quiet media-stream play, so older bookings keep working.
    val at = sound.lastIndexOf('@')
    val level = if (at > 0) sound.substring(at + 1).toFloatOrNull()?.coerceIn(0.05f, 1f) else null
    val path = if (level != null) sound.substring(0, at) else sound
    val audio = getSystemService(Context.AUDIO_SERVICE) as AudioManager
    keysStream = if (level != null) AudioManager.STREAM_ALARM else AudioManager.STREAM_MUSIC
    if (level != null) {
      setTo(AudioManager.STREAM_ALARM, level)
    } else if (audio.getStreamVolume(AudioManager.STREAM_MUSIC) == 0) {
      raiseTo(AudioManager.STREAM_MUSIC, 0.2f)
    }
    try {
      val uri = if (path.startsWith("/")) Uri.fromFile(java.io.File(path)) else Uri.parse(path)
      player = MediaPlayer().apply {
        setAudioAttributes(
          AudioAttributes.Builder()
            .setUsage(if (level != null) AudioAttributes.USAGE_ALARM else AudioAttributes.USAGE_MEDIA)
            .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
            .build()
        )
        setWakeMode(this@AdhanService, PowerManager.PARTIAL_WAKE_LOCK)
        setDataSource(this@AdhanService, uri)
        // On the media stream: softer than the phone's own setting, a
        // recitation in the room. On the alarm stream the level is the stream's.
        if (level == null) setVolume(QUIET, QUIET)
        setOnCompletionListener { finish() }
        setOnErrorListener { _, _, _ -> finish(); true }
        prepare()
        start()
      }
      if (level != null) holdLevel(level)
    } catch (e: Exception) {
      finish()
    }
  }

  /** The stream raised for this sound, and the level to put it back to. */
  private var restoreStream: Int? = null
  private var restoreVolume: Int? = null

  /** Sets `stream` to `share` of its maximum, remembering where it was. */
  private fun raiseTo(stream: Int, share: Float) {
    try {
      val audio = getSystemService(Context.AUDIO_SERVICE) as AudioManager
      val max = audio.getStreamMaxVolume(stream)
      val was = audio.getStreamVolume(stream)
      val target = maxOf(1, (max * share).toInt())
      if (was >= target) return
      audio.setStreamVolume(stream, target, 0)
      restoreStream = stream
      restoreVolume = was
    } catch (_: Exception) {
      // Do Not Disturb can refuse it; then it plays as loud as it may.
    }
  }

  /** Sets `stream` to exactly `share` of its maximum — up or down — remembering where it was. */
  private fun setTo(stream: Int, share: Float) {
    try {
      val audio = getSystemService(Context.AUDIO_SERVICE) as AudioManager
      val max = audio.getStreamMaxVolume(stream)
      val was = audio.getStreamVolume(stream)
      val target = maxOf(1, Math.round(max * share))
      // Remembered even when it is already there, so a phone that moves it
      // during the sound still gets the reader's own level back after.
      restoreStream = stream
      restoreVolume = was
      ownVolume = target
      if (was != target) audio.setStreamVolume(stream, target, 0)
    } catch (_: Exception) {
      // Do Not Disturb can refuse it; then it plays as the phone allows.
    }
  }

  private fun restoreMediaVolume() {
    val stream = restoreStream ?: return
    val was = restoreVolume ?: return
    restoreStream = null
    restoreVolume = null
    try {
      val audio = getSystemService(Context.AUDIO_SERVICE) as AudioManager
      audio.setStreamVolume(stream, was, 0)
    } catch (_: Exception) {}
  }

  private fun notification(title: String, body: String): Notification {
    val nm = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && nm.getNotificationChannel(CHANNEL_ID) == null) {
      // Silent: the sound comes from the player, not the notification.
      val channel = NotificationChannel(CHANNEL_ID, "الأذان والقيام", NotificationManager.IMPORTANCE_HIGH)
      channel.setSound(null, null)
      channel.enableVibration(false)
      nm.createNotificationChannel(channel)
    }

    val stop = PendingIntent.getService(
      this, 1,
      Intent(this, AdhanService::class.java).setAction(ACTION_STOP),
      PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT,
    )
    val open = packageManager.getLaunchIntentForPackage(packageName)?.let {
      PendingIntent.getActivity(this, 2, it, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
    }
    val icon = resources.getIdentifier("notification_icon", "drawable", packageName)
      .takeIf { it != 0 } ?: applicationInfo.icon

    return NotificationCompat.Builder(this, CHANNEL_ID)
      .setSmallIcon(icon)
      // A foreground service may fill its card: the app's dark night, so the
      // system sets the words in white over it, clear on any shade.
      .setColor(0xFF1A140E.toInt())
      .setColorized(true)
      .setContentTitle(title)
      .setContentText(body)
      .setCategory(NotificationCompat.CATEGORY_ALARM)
      .setPriority(NotificationCompat.PRIORITY_HIGH)
      .setOngoing(true)
      .setContentIntent(open)
      .addAction(0, "إيقاف", stop)
      .build()
  }

  private fun releasePlayer() {
    stopHolding()
    player?.let {
      try { it.stop() } catch (_: Exception) {}
      it.release()
    }
    player = null
  }

  private fun finish() {
    callPlaying = false
    adhanPlaying = false
    // First, so the volume put back below is not taken for a button press.
    stopListening()
    releasePlayer()
    restoreMediaVolume()
    releaseFocus()
    ServiceCompat.stopForeground(this, ServiceCompat.STOP_FOREGROUND_REMOVE)
    stopSelf()
  }

  override fun onDestroy() {
    callPlaying = false
    stopListening()
    releasePlayer()
    restoreMediaVolume()
    releaseFocus()
    super.onDestroy()
  }

  companion object {
    const val ACTION_STOP = "expo.modules.adhanalarm.STOP"
    const val EXTRA_SOUND = "sound"
    const val EXTRA_TITLE = "title"
    const val EXTRA_BODY = "body"
    const val EXTRA_SOFT = "soft"
    const val EXTRA_CALL = "call"
    const val EXTRA_ADHAN = "adhan"

    /**
     * An adhan, an iqama or the qiyam alarm is sounding. A short reminder that
     * comes in meanwhile is dropped (AlarmReceiver) rather than cutting it off.
     */
    @Volatile
    var callPlaying = false
    /** The last adhan was stopped by the reader before its end. */
    @Volatile
    var adhanSilenced = false
    /** Long enough for the screen to light for the adhan and our own volume change to settle. */
    private const val ARM_DELAY_MS = 2500L
    private const val VOLUME_CHANGED = "android.media.VOLUME_CHANGED_ACTION"
    private const val EXTRA_VOLUME_STREAM_TYPE = "android.media.EXTRA_VOLUME_STREAM_TYPE"
    private const val EXTRA_VOLUME_STREAM_VALUE = "android.media.EXTRA_VOLUME_STREAM_VALUE"
    private const val EXTRA_PREV_VOLUME_STREAM_VALUE = "android.media.EXTRA_PREV_VOLUME_STREAM_VALUE"

    private const val CHANNEL_ID = "adhan-playing"
    private const val NOTIFICATION_ID = 7301
    /** The recitation's own level, on top of the phone's media volume. */
    private const val QUIET = 0.45f
    /** How often, and how many times, the level is checked once a sound starts: its first six seconds. */
    private const val HOLD_EVERY_MS = 500L
    private const val HOLD_CHECKS = 12

    fun start(context: Context, sound: String, title: String, body: String, soft: Boolean = false, call: Boolean = false, adhan: Boolean = false) {
      val intent = Intent(context, AdhanService::class.java)
        .putExtra(EXTRA_SOUND, sound)
        .putExtra(EXTRA_TITLE, title)
        .putExtra(EXTRA_BODY, body)
        .putExtra(EXTRA_SOFT, soft)
        .putExtra(EXTRA_CALL, call)
        .putExtra(EXTRA_ADHAN, adhan)
      startService(context, intent)
    }

    fun stop(context: Context) {
      context.startService(Intent(context, AdhanService::class.java).setAction(ACTION_STOP))
    }
  }
}
