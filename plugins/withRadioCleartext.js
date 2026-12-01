// Lets the app open plain-http audio streams from a short list of radio hosts.
//
// إذاعة القرآن الكريم من القاهرة is carried by radiojar, which only serves the
// audio over http: even its https address answers with a redirect to an
// http one. Android refuses cleartext traffic by default, so the station never
// started. This allows cleartext for radiojar's hosts alone — everything else
// in the app stays https-only — through a network security config.

const fs = require('fs')
const path = require('path')
const { withAndroidManifest, withDangerousMod } = require('expo/config-plugins')

const DOMAINS = ['radiojar.com']

const XML = `<?xml version="1.0" encoding="utf-8"?>
<network-security-config>
  <base-config cleartextTrafficPermitted="false" />
  <domain-config cleartextTrafficPermitted="true">
${DOMAINS.map((d) => `    <domain includeSubdomains="true">${d}</domain>`).join('\n')}
  </domain-config>
</network-security-config>
`

function withRadioCleartext(config) {
  config = withDangerousMod(config, [
    'android',
    async (cfg) => {
      const dir = path.join(cfg.modRequest.platformProjectRoot, 'app', 'src', 'main', 'res', 'xml')
      fs.mkdirSync(dir, { recursive: true })
      fs.writeFileSync(path.join(dir, 'network_security_config.xml'), XML)
      return cfg
    },
  ])
  config = withAndroidManifest(config, (cfg) => {
    const app = cfg.modResults.manifest.application?.[0]
    if (app) app.$['android:networkSecurityConfig'] = '@xml/network_security_config'
    return cfg
  })
  return config
}

module.exports = withRadioCleartext
