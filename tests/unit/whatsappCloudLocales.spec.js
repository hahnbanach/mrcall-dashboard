import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import enUS from '@/i18n/locales/en-US.json'
import itIT from '@/i18n/locales/it-IT.json'
import esES from '@/i18n/locales/es-ES.json'
import frFR from '@/i18n/locales/fr-FR.json'
import deDE from '@/i18n/locales/de-DE.json'
import nlNL from '@/i18n/locales/nl-NL.json'
import svSE from '@/i18n/locales/sv-SE.json'
import daDK from '@/i18n/locales/da-DK.json'
import nbNO from '@/i18n/locales/nb-NO.json'
import fiFI from '@/i18n/locales/fi-FI.json'
import etEE from '@/i18n/locales/et-EE.json'
import elGR from '@/i18n/locales/el-GR.json'
import { signupFailure, sendFailure } from '@/utils/WhatsappSignup'

/**
 * The WhatsApp page (src/components/WhatsappCloudApi.vue) and its menu entry read `components.whatsappCloud.*`.
 * Narrow to those keys, as tests/unit/billingLocales.spec.js is to its own: a whole-file parity test would fail on
 * keys the locales already disagree on elsewhere. A missing key would show the raw dotted path to the customer in
 * the middle of connecting a number.
 */
const LOCALES = {
  'en-US': enUS, 'it-IT': itIT, 'es-ES': esES, 'fr-FR': frFR, 'de-DE': deDE, 'nl-NL': nlNL,
  'sv-SE': svSE, 'da-DK': daDK, 'nb-NO': nbNO, 'fi-FI': fiFI, 'et-EE': etEE, 'el-GR': elGR,
}

function flatten (obj, prefix = '') {
  return Object.entries(obj).flatMap(([key, value]) => {
    const path = prefix ? `${prefix}.${key}` : key
    return value && typeof value === 'object' ? flatten(value, path) : [[path, value]]
  })
}

const placeholders = (text) => (text.match(/\{[a-zA-Z]+\}/g) || []).sort()
const reference = Object.fromEntries(flatten(enUS.components.whatsappCloud))
const httpError = (status, data) => ({ response: { status, data } })

// Labels that are the same word in several languages, or a name: not a sign of an untranslated string.
const MAY_EQUAL_ENGLISH = new Set(['title', 'pin.label', 'send.typeText', 'history.type', 'history.status', 'history.contact',
  'history.message', 'send.text', 'send.button', 'history.date'])

describe('WhatsApp page: every key in all 12 locales', () => {
  it('en-US has a message for every answer of StarChat the page can receive', () => {
    const signupCodes = ['phone_number_in_use', 'business_already_connected', 'code_exchange_failed', 'number_not_in_account',
      'pin_required', 'subscribe_failed', 'register_failed', 'meta_unavailable', 'not_configured']
    const signupKeys = [
      ...signupCodes.map((code) => signupFailure(httpError(409, { code })).key),
      signupFailure(httpError(403, '')).key,
      signupFailure(httpError(500, '')).key,
      signupFailure(new Error('Network Error')).key,
      'connected', 'metaDetail'
    ]
    for (const key of signupKeys) expect(reference, `answer.${key}`).toHaveProperty([`answer.${key}`])
    const sendKeys = [
      sendFailure(httpError(409, { code: 'window_closed', lastInboundAt: 1 })).key,
      sendFailure(httpError(400, { error: 'credentials_inactive' })).key,
      sendFailure(httpError(400, { error: 'send_failed', metaError: 'x' })).key,
      sendFailure(httpError(500, '')).key,
      'windowClosedNever'
    ]
    for (const key of sendKeys) expect(reference, `send.${key}`).toHaveProperty([`send.${key}`])
  })

  it('en-US has every key the page and the menu name literally', () => {
    const read = (file) => readFileSync(join(__dirname, '../../src', file), 'utf8')
    const source = read('components/WhatsappCloudApi.vue') + read('components/Businesses.vue')
    const literal = [...source.matchAll(/components\.whatsappCloud\.([A-Za-z.]+[A-Za-z])['"]/g)].map((m) => m[1])
    expect(literal.length).toBeGreaterThan(40)
    for (const key of new Set(literal)) expect(reference, key).toHaveProperty([key])
    // the keys built at run time: outcomes of Meta's window, the number's states, message statuses, quality
    for (const key of ['outcome.cancelled', 'outcome.cancelledNoStep', 'outcome.metaError', 'outcome.metaErrorNoMessage',
      'outcome.metaReference', 'outcome.noCode', 'outcome.noSession', 'outcome.noNumber', 'outcome.accountOnly', 'outcome.diagnosticHint', 'outcome.businessAppNumber',
      'outcome.sdkError', 'status.connected', 'status.restricted', 'status.disconnecting', 'status.restrictedText',
      'status.disconnectingText', 'status.quality.GREEN', 'status.quality.YELLOW', 'status.quality.RED', 'status.quality.UNKNOWN',
      'history.inbound', 'history.outbound', 'history.statuses.sent', 'history.statuses.delivered', 'history.statuses.read',
      'history.statuses.failed', 'history.statuses.received', 'disconnect.metaFailed', 'disconnect.failed']) {
      expect(reference, key).toHaveProperty([key])
    }
  })

  it('every locale has the card button labels, the chat menu entry, the plan notice and the plan refusal', () => {
    for (const [locale, messages] of Object.entries(LOCALES)) {
      const b = messages.components.businesses
      for (const key of ['whatsappConnect', 'whatsappLocked', 'whatsappBlocked', 'tryChat'])
        expect(typeof b[key] === 'string' && b[key].trim() !== '', `${locale} businesses.${key}`).toBe(true)
      expect(b.whatsappBlocked, locale).toContain('{number}')
      const w = messages.components.whatsappCloud
      expect(w.planNotice.title && w.planNotice.text && w.answer.planRequired, locale).toBeTruthy()
    }
    expect(enUS.components.businesses.whatsappLocked).toBe('Connect WhatsApp via Meta (from Starter)')
    expect(enUS.components.businesses.whatsappConnect).toBe('Connect WhatsApp via Meta')
    expect(enUS.components.businesses.tryChat).toBe('Try the assistant in chat')
    expect(itIT.components.businesses.tryChat).toBe("Prova l'assistente in chat")
  })

  it("en-US carries Meta's reminder that the customer adds their own payment method in Meta", () => {
    expect(reference['connect.payment']).toMatch(/payment method/)
    expect(reference['connect.payment']).toMatch(/WhatsApp Manager/)
    expect(reference['connect.payment']).toMatch(/cannot pay Meta/)
  })

  for (const [locale, messages] of Object.entries(LOCALES)) {
    it(`${locale} carries the same keys, each a non-empty string with the same placeholders`, () => {
      const block = messages.components?.whatsappCloud
      expect(block, `${locale} has no components.whatsappCloud`).toBeTruthy()
      const entries = Object.fromEntries(flatten(block))
      expect(Object.keys(entries).sort()).toEqual(Object.keys(reference).sort())
      for (const [key, value] of Object.entries(entries)) {
        expect(typeof value === 'string' && value.trim() !== '', `${locale} ${key}`).toBe(true)
        expect(placeholders(value), `${locale} ${key} placeholders`).toEqual(placeholders(reference[key]))
        // vue-i18n reads these as syntax: a linked message and a plural separator
        expect(value, `${locale} ${key}`).not.toMatch(/[@|]/)
      }
      expect(entries['connect.payment']).toContain('WhatsApp Manager')
      expect(entries['connect.payment']).toContain('Meta')
      if (locale !== 'en-US') {
        const copied = Object.keys(entries).filter((key) =>
          entries[key] === reference[key] && reference[key].length > 12 && !MAY_EQUAL_ENGLISH.has(key))
        expect(copied, `${locale} copies English text`).toEqual([])
      }
    })
  }
})
