package expo.modules.adhanalarm

import android.content.Context
import android.content.Intent
import android.net.Uri
import androidx.core.content.FileProvider
import java.io.File

/**
 * A picture handed straight to one WhatsApp chat: the file through
 * expo-sharing's provider, the number as WhatsApp's `jid`. Tries WhatsApp,
 * then WhatsApp Business; false when neither is installed.
 */
object WhatsAppShare {
  private val PACKAGES = listOf("com.whatsapp", "com.whatsapp.w4b")

  fun send(ctx: Context, fileUrl: String, phone: String): Boolean {
    val path = Uri.parse(fileUrl).path ?: fileUrl
    val file = File(path)
    if (!file.exists()) return false
    val uri = FileProvider.getUriForFile(ctx, ctx.packageName + ".SharingFileProvider", file)
    val digits = phone.filter { it.isDigit() }
    for (pkg in PACKAGES) {
      val intent = Intent(Intent.ACTION_SEND).apply {
        type = "image/png"
        setPackage(pkg)
        putExtra(Intent.EXTRA_STREAM, uri)
        putExtra("jid", "$digits@s.whatsapp.net")
        addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_ACTIVITY_NEW_TASK)
      }
      if (intent.resolveActivity(ctx.packageManager) == null) continue
      ctx.grantUriPermission(pkg, uri, Intent.FLAG_GRANT_READ_URI_PERMISSION)
      return try { ctx.startActivity(intent); true } catch (_: Exception) { false }
    }
    return false
  }

  /**
   * The picture to one email address, with its subject and words, through
   * whichever mail app the reader picks — mail apps only, no other sharer.
   */
  fun email(ctx: Context, fileUrl: String, to: String, subject: String, body: String): Boolean {
    val path = Uri.parse(fileUrl).path ?: fileUrl
    val file = File(path)
    if (!file.exists()) return false
    val uri = FileProvider.getUriForFile(ctx, ctx.packageName + ".SharingFileProvider", file)
    val send = Intent(Intent.ACTION_SEND).apply {
      type = "image/png"
      putExtra(Intent.EXTRA_EMAIL, arrayOf(to))
      putExtra(Intent.EXTRA_SUBJECT, subject)
      putExtra(Intent.EXTRA_TEXT, body)
      putExtra(Intent.EXTRA_STREAM, uri)
      // Only the apps that answer mailto: — the mail apps.
      selector = Intent(Intent.ACTION_SENDTO, Uri.parse("mailto:"))
      addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
    }
    val chooser = Intent.createChooser(send, "ابعت الإثبات بالإيميل").addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_GRANT_READ_URI_PERMISSION)
    return try { ctx.startActivity(chooser); true } catch (_: Exception) { false }
  }
}
