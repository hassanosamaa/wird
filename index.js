// Polyfills — must run before any other module
if (typeof global.DOMException === 'undefined') {
  global.DOMException = class DOMException extends Error {
    constructor(message, name) {
      super(message)
      this.name = name || 'DOMException'
    }
  }
}

if (typeof global.TextEncoder === 'undefined') {
  global.TextEncoder = class TextEncoder {
    encode(str) {
      const buf = []
      for (let i = 0; i < str.length; i++) buf.push(str.charCodeAt(i))
      return new Uint8Array(buf)
    }
  }
}

if (typeof global.TextDecoder === 'undefined') {
  global.TextDecoder = class TextDecoder {
    decode(buf) {
      return String.fromCharCode(...new Uint8Array(buf))
    }
  }
}

// The home screen widget draws itself in a small task of its own, even with
// the app closed — registered here, before the app, so Android can wake it.
// Only where this build carries the widget: the library throws on import
// otherwise, and older builds get the same over-the-air updates.
if (require('./src/widget/available').widgetsAvailable()) {
  const { registerWidgetTaskHandler } = require('react-native-android-widget')
  const { widgetTaskHandler } = require('./src/widget/taskHandler')
  registerWidgetTaskHandler(widgetTaskHandler)
}

require('expo-router/entry')
