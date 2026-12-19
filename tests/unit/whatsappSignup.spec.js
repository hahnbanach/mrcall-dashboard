import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import {
  channelAvailable, signupSettings, isFacebookOrigin, readSignupEvent, loginOptions, launchEmbeddedSignup,
  signupRequest, signupFailure, whatsappButtonState, planBlocksNumber, signupMayHaveSucceeded, signupConfirmed, sendFailure, historyTotal, isPin, loadFacebookSdk, SDK_URL, SESSION_GRACE_MS
} from '@/utils/WhatsappSignup'

/**
 * The WhatsApp page's flow logic (src/utils/WhatsappSignup.js), without a screen: when the channel counts as
 * available, which `message` events are Meta's signup events, how the two halves of Embedded Signup (the session
 * event and the code) are paired whatever their order, and which message each answer of StarChat gets.
 */

const FACEBOOK = 'https://www.facebook.com'
const finishEvent = (data = {}, event = 'FINISH') => ({
  origin: FACEBOOK,
  data: JSON.stringify({ type: 'WA_EMBEDDED_SIGNUP', event, data: { phone_number_id: '111', waba_id: '222', business_id: '333', ...data } })
})
const httpError = (status, data) => ({ response: { status, data } })

/** A window stand-in that keeps its `message` listeners, and an SDK stand-in that keeps what FB.login was given. */
function stage () {
  const listeners = new Set()
  const target = {
    addEventListener: vi.fn((type, fn) => { if (type === 'message') listeners.add(fn) }),
    removeEventListener: vi.fn((type, fn) => { if (type === 'message') listeners.delete(fn) })
  }
  const FB = { login: vi.fn() }
  return {
    target,
    FB,
    listeners,
    post: (event) => [...listeners].forEach((fn) => fn(event)),
    closeWith: (response) => FB.login.mock.calls[0][0](response)
  }
}

describe('availability', () => {
  it('counts only an explicit available: true', () => {
    expect(channelAvailable({ available: true })).toBe(true)
    // an older StarChat, and production: the status route answers without the field
    expect(channelAvailable({ connected: false, businessId: 'b' })).toBe(false)
    expect(channelAvailable({ available: 'true' })).toBe(false)
    expect(channelAvailable({ available: 1 })).toBe(false)
    expect(channelAvailable({})).toBe(false)
    expect(channelAvailable(null)).toBe(false)
    expect(channelAvailable(undefined)).toBe(false)
    expect(channelAvailable('available')).toBe(false)
    expect(channelAvailable([])).toBe(false)
  })

  it('gives the signup its settings only when all three are usable', () => {
    const status = { available: true, appId: '953230817057346', configId: '1234567890', graphVersion: 'v25.0' }
    expect(signupSettings(status)).toEqual({ appId: '953230817057346', configId: '1234567890', graphVersion: 'v25.0' })
    expect(signupSettings({ ...status, appId: 953230817057346 })).toMatchObject({ appId: '953230817057346' })
    expect(signupSettings({ ...status, available: false })).toBeNull()
    expect(signupSettings({ ...status, appId: '' })).toBeNull()
    expect(signupSettings({ ...status, configId: null })).toBeNull()
    expect(signupSettings({ ...status, graphVersion: '25.0' })).toBeNull()
    expect(signupSettings({ ...status, graphVersion: undefined })).toBeNull()
    expect(signupSettings(null)).toBeNull()
  })
})

describe('the message listener', () => {
  it('accepts facebook.com and its subdomains over https, and nothing that merely ends the same', () => {
    expect(isFacebookOrigin('https://www.facebook.com')).toBe(true)
    expect(isFacebookOrigin('https://facebook.com')).toBe(true)
    expect(isFacebookOrigin('https://web.facebook.com')).toBe(true)
    expect(isFacebookOrigin('https://business.facebook.com')).toBe(true)
    expect(isFacebookOrigin('https://notfacebook.com')).toBe(false)
    expect(isFacebookOrigin('https://facebook.com.example.org')).toBe(false)
    expect(isFacebookOrigin('http://www.facebook.com')).toBe(false)
    expect(isFacebookOrigin('https://dashboard-test.mrcall.ai')).toBe(false)
    expect(isFacebookOrigin('null')).toBe(false)
    expect(isFacebookOrigin('')).toBe(false)
    expect(isFacebookOrigin(undefined)).toBe(false)
  })

  it('reads a finish, as a string or as an object', () => {
    const expected = { kind: 'finish', name: 'FINISH', fields: 'business_id,phone_number_id,waba_id', onBusinessApp: false, phoneNumberId: '111', wabaId: '222', metaBusinessId: '333' }
    expect(readSignupEvent(finishEvent())).toEqual(expected)
    expect(readSignupEvent({ origin: FACEBOOK, data: JSON.parse(finishEvent().data) })).toEqual(expected)
  })

  it('reads the account from messaging_account_ids, where version 5 puts it', () => {
    const event = {
      origin: FACEBOOK,
      data: JSON.stringify({
        type: 'WA_EMBEDDED_SIGNUP',
        event: 'FINISH',
        data: { phone_number_id: '111', is_on_biz_app: false, messaging_account_ids: ['777'], primary_waac_ids: [], business_id: '333' }
      })
    }
    expect(readSignupEvent(event)).toMatchObject({ kind: 'finish', wabaId: '777', phoneNumberId: '111', onBusinessApp: false })
  })

  it('marks a number that stays in the WhatsApp Business app', () => {
    expect(readSignupEvent(finishEvent({ is_on_biz_app: true }, 'FINISH_WHATSAPP_BUSINESS_APP_ONBOARDING')).onBusinessApp).toBe(true)
    expect(readSignupEvent(finishEvent({}, 'FINISH_WHATSAPP_BUSINESS_APP_ONBOARDING')).onBusinessApp).toBe(true)
    expect(readSignupEvent(finishEvent({ is_on_biz_app: true })).onBusinessApp).toBe(true)
  })

  it('reads a cancel with its step and an error with its message and reference', () => {
    const cancel = { origin: FACEBOOK, data: JSON.stringify({ type: 'WA_EMBEDDED_SIGNUP', event: 'CANCEL', data: { current_step: 'PHONE_NUMBER_SETUP' } }) }
    expect(readSignupEvent(cancel)).toEqual({ kind: 'cancel', step: 'PHONE_NUMBER_SETUP' })
    const error = {
      origin: FACEBOOK,
      data: JSON.stringify({ type: 'WA_EMBEDDED_SIGNUP', event: 'ERROR', data: { error_message: 'Something went wrong', error_code: 524126, session_id: 's-1', timestamp: '1' } })
    }
    expect(readSignupEvent(error)).toEqual({ kind: 'error', message: 'Something went wrong', reference: '524126 / s-1' })
  })

  it('ignores everything else', () => {
    // another origin, even with the right body
    expect(readSignupEvent({ ...finishEvent(), origin: 'https://notfacebook.com' })).toBeNull()
    expect(readSignupEvent({ ...finishEvent(), origin: 'https://dashboard-test.mrcall.ai' })).toBeNull()
    // the SDK's own traffic: not JSON, or JSON of another type
    expect(readSignupEvent({ origin: FACEBOOK, data: 'cb=f1234&domain=dashboard' })).toBeNull()
    expect(readSignupEvent({ origin: FACEBOOK, data: JSON.stringify({ type: 'OTHER', event: 'FINISH' }) })).toBeNull()
    expect(readSignupEvent({ origin: FACEBOOK, data: JSON.stringify({ type: 'WA_EMBEDDED_SIGNUP', event: 'SOMETHING_NEW' }) })).toBeNull()
    expect(readSignupEvent({ origin: FACEBOOK, data: 'null' })).toBeNull()
    expect(readSignupEvent({ origin: FACEBOOK, data: 42 })).toBeNull()
    expect(readSignupEvent({ origin: FACEBOOK })).toBeNull()
    expect(readSignupEvent(null)).toBeNull()
  })
})

describe('FB.login', () => {
  it('is asked for a code, with the configuration, as version 5 without the Business app offer', () => {
    expect(loginOptions('1234567890')).toEqual({
      config_id: '1234567890',
      response_type: 'code',
      override_default_response_type: true,
      extras: { version: 'v5', features: [{ name: 'whatsapp_business_app_onboarding', enabled: false }] }
    })
  })
})

describe('the two halves of Embedded Signup', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  it('registers the listener and calls FB.login before returning, inside the click', () => {
    const { target, FB } = stage()
    launchEmbeddedSignup({ FB, configId: '99', target })
    expect(target.addEventListener).toHaveBeenCalledWith('message', expect.any(Function))
    expect(FB.login).toHaveBeenCalledTimes(1)
    const [callback, options] = FB.login.mock.calls[0]
    expect(options).toEqual(loginOptions('99'))
    // the SDK refuses an async function as its callback
    expect(callback.constructor.name).toBe('Function')
    expect(target.addEventListener.mock.invocationCallOrder[0]).toBeLessThan(FB.login.mock.invocationCallOrder[0])
  })

  it('pairs the session event with the code: event first, as Meta sends them', async () => {
    const s = stage()
    const run = launchEmbeddedSignup({ FB: s.FB, configId: '99', target: s.target })
    s.post(finishEvent())
    s.closeWith({ authResponse: { code: 'CODE-1' }, status: 'connected' })
    await expect(run.promise).resolves.toEqual({ outcome: 'finished', code: 'CODE-1', phoneNumberId: '111', wabaId: '222', metaBusinessId: '333' })
    expect(s.listeners.size).toBe(0)
  })

  it('pairs them when the code arrives first and the event within the grace time', async () => {
    const s = stage()
    const run = launchEmbeddedSignup({ FB: s.FB, configId: '99', target: s.target })
    const settled = vi.fn()
    run.promise.then(settled)
    s.closeWith({ authResponse: { code: 'CODE-2' } })
    await vi.advanceTimersByTimeAsync(SESSION_GRACE_MS - 1)
    expect(settled).not.toHaveBeenCalled()
    s.post(finishEvent())
    await expect(run.promise).resolves.toMatchObject({ outcome: 'finished', code: 'CODE-2', phoneNumberId: '111' })
  })

  it('does not post half a signup: a code and no session event is no_session after the grace time', async () => {
    const s = stage()
    const run = launchEmbeddedSignup({ FB: s.FB, configId: '99', target: s.target })
    s.closeWith({ authResponse: { code: 'CODE-3' } })
    await vi.advanceTimersByTimeAsync(SESSION_GRACE_MS)
    await expect(run.promise).resolves.toMatchObject({ outcome: 'no_session' })
    expect(s.listeners.size).toBe(0)
  })

  it('reports a finish without a code: the window closed on the last screen without Finish', async () => {
    const s = stage()
    const run = launchEmbeddedSignup({ FB: s.FB, configId: '99', target: s.target })
    s.post(finishEvent())
    s.closeWith({ authResponse: null, status: 'unknown' })
    await expect(run.promise).resolves.toMatchObject({ outcome: 'no_code' })
  })

  it('reports a cancel with the step the customer left at', async () => {
    const s = stage()
    const run = launchEmbeddedSignup({ FB: s.FB, configId: '99', target: s.target })
    s.post({ origin: FACEBOOK, data: JSON.stringify({ type: 'WA_EMBEDDED_SIGNUP', event: 'CANCEL', data: { current_step: 'BUSINESS_ACCOUNT_SELECTION' } }) })
    s.closeWith({ authResponse: null, status: 'unknown' })
    await expect(run.promise).resolves.toEqual({ outcome: 'cancelled', step: 'BUSINESS_ACCOUNT_SELECTION' })
  })

  it('reports a window closed with no event at all as cancelled, after the grace time', async () => {
    const s = stage()
    const run = launchEmbeddedSignup({ FB: s.FB, configId: '99', target: s.target })
    s.closeWith({ status: 'unknown' })
    await vi.advanceTimersByTimeAsync(SESSION_GRACE_MS)
    await expect(run.promise).resolves.toEqual({ outcome: 'cancelled', step: '' })
  })

  it('reports an error Meta showed when the window then closed without a code', async () => {
    const s = stage()
    const run = launchEmbeddedSignup({ FB: s.FB, configId: '99', target: s.target })
    s.post({ origin: FACEBOOK, data: JSON.stringify({ type: 'WA_EMBEDDED_SIGNUP', event: 'ERROR', data: { error_message: 'Try later', error_code: '7', session_id: 'abc' } }) })
    s.closeWith({ authResponse: null })
    await expect(run.promise).resolves.toMatchObject({ outcome: 'meta_error', message: 'Try later', reference: '7 / abc' })
  })

  it('lets the customer go on after an error: a later finish wins, and a finish is never replaced', async () => {
    const s = stage()
    const run = launchEmbeddedSignup({ FB: s.FB, configId: '99', target: s.target })
    s.post({ origin: FACEBOOK, data: JSON.stringify({ type: 'WA_EMBEDDED_SIGNUP', event: 'ERROR', data: { error_message: 'Try later' } }) })
    s.post(finishEvent())
    s.post({ origin: FACEBOOK, data: JSON.stringify({ type: 'WA_EMBEDDED_SIGNUP', event: 'CANCEL', data: { current_step: 'X' } }) })
    s.closeWith({ authResponse: { code: 'CODE-4' } })
    await expect(run.promise).resolves.toMatchObject({ outcome: 'finished', code: 'CODE-4' })
  })

  it('carries a diagnostic with event names and field NAMES only, never values or the code', async () => {
    const s = stage()
    const run = launchEmbeddedSignup({ FB: s.FB, configId: '99', target: s.target })
    s.post({ origin: FACEBOOK, data: JSON.stringify({ type: 'WA_EMBEDDED_SIGNUP', event: 'SOMETHING_NEW', data: { secret_value: 'VALUE-XYZ', b: 1 } }) })
    s.post({ origin: FACEBOOK, data: 'not json' })
    s.closeWith({ authResponse: { code: 'CODE-SECRET' }, status: 'connected' })
    await vi.advanceTimersByTimeAsync(SESSION_GRACE_MS)
    const result = await run.promise
    expect(result.outcome).toBe('no_session')
    expect(result.diagnostic).toContain('event=SOMETHING_NEW')
    expect(result.diagnostic).toContain('data=[b,secret_value]')
    expect(result.diagnostic).toContain('not a JSON object')
    expect(result.diagnostic).toContain('config_id=yes')
    expect(result.diagnostic).toContain('extras.version=v5')
    expect(result.diagnostic).toContain('authResponse=[code]')
    expect(result.diagnostic).not.toContain('VALUE-XYZ')
    expect(result.diagnostic).not.toContain('CODE-SECRET')
  })

  it('says so when Meta posted no message at all (a plain login)', async () => {
    const s = stage()
    const run = launchEmbeddedSignup({ FB: s.FB, configId: '99', target: s.target })
    s.closeWith({ authResponse: { code: 'CODE-6' } })
    await vi.advanceTimersByTimeAsync(SESSION_GRACE_MS)
    const result = await run.promise
    expect(result.diagnostic).toContain('no message from facebook.com received')
  })

  it('reports a finish with an account and no number as account_only, reading object ids too', async () => {
    const s = stage()
    const run = launchEmbeddedSignup({ FB: s.FB, configId: '99', target: s.target })
    s.post({ origin: FACEBOOK, data: JSON.stringify({ type: 'WA_EMBEDDED_SIGNUP', event: 'FINISH_ONLY_WABA', data: { messaging_account_ids: [{ id: '222' }] } }) })
    s.closeWith({ authResponse: { code: 'CODE-7' } })
    const result = await run.promise
    expect(result.outcome).toBe('account_only')
    expect(result.diagnostic).toContain('FINISH_ONLY_WABA')
  })

  it('never pairs a code with an event from another origin', async () => {
    const s = stage()
    const run = launchEmbeddedSignup({ FB: s.FB, configId: '99', target: s.target })
    s.post({ ...finishEvent({ phone_number_id: '666', waba_id: '666' }), origin: 'https://evil.example' })
    s.closeWith({ authResponse: { code: 'CODE-5' } })
    await vi.advanceTimersByTimeAsync(SESSION_GRACE_MS)
    await expect(run.promise).resolves.toMatchObject({ outcome: 'no_session' })
  })

  it('refuses a finish without a number or an account, and a number that stays in the Business app', async () => {
    let s = stage()
    let run = launchEmbeddedSignup({ FB: s.FB, configId: '99', target: s.target })
    s.post(finishEvent({ phone_number_id: undefined }, 'FINISH_ONLY_WABA'))
    s.closeWith({ authResponse: { code: 'C' } })
    await expect(run.promise).resolves.toMatchObject({ outcome: 'account_only' })

    s = stage()
    run = launchEmbeddedSignup({ FB: s.FB, configId: '99', target: s.target })
    s.post(finishEvent({ is_on_biz_app: true }, 'FINISH_WHATSAPP_BUSINESS_APP_ONBOARDING'))
    s.closeWith({ authResponse: { code: 'C' } })
    await expect(run.promise).resolves.toMatchObject({ outcome: 'business_app_number' })
  })

  it('settles once: a second callback or a late event changes nothing', async () => {
    const s = stage()
    const run = launchEmbeddedSignup({ FB: s.FB, configId: '99', target: s.target })
    s.post(finishEvent())
    s.closeWith({ authResponse: { code: 'FIRST' } })
    s.closeWith({ authResponse: { code: 'SECOND' } })
    await expect(run.promise).resolves.toMatchObject({ code: 'FIRST' })
  })

  it('removes the listener when the page is left, and when FB.login throws', async () => {
    let s = stage()
    let run = launchEmbeddedSignup({ FB: s.FB, configId: '99', target: s.target })
    run.cancel()
    await expect(run.promise).resolves.toEqual({ outcome: 'abandoned' })
    expect(s.listeners.size).toBe(0)

    s = stage()
    s.FB.login.mockImplementation(() => { throw new Error('init not called') })
    const quiet = vi.spyOn(console, 'error').mockImplementation(() => {})
    run = launchEmbeddedSignup({ FB: s.FB, configId: '99', target: s.target })
    await expect(run.promise).resolves.toEqual({ outcome: 'sdk_error' })
    expect(s.listeners.size).toBe(0)
    quiet.mockRestore()
  })
})

describe('the signup request', () => {
  const finished = { outcome: 'finished', code: 'CODE', phoneNumberId: '111', wabaId: '222', metaBusinessId: '333' }

  it('posts the code and the session ids together, and never a token', () => {
    expect(signupRequest('biz-1', finished)).toEqual({ businessId: 'biz-1', code: 'CODE', wabaId: '222', phoneNumberId: '111', metaBusinessId: '333' })
  })

  it('leaves out what it does not have and adds the PIN only when asked', () => {
    expect(signupRequest('biz-1', { ...finished, metaBusinessId: '' })).toEqual({ businessId: 'biz-1', code: 'CODE', wabaId: '222', phoneNumberId: '111' })
    expect(signupRequest('biz-1', finished, '123456').existingPin).toBe('123456')
  })

  it('knows a PIN as six digits', () => {
    expect(isPin('123456')).toBe(true)
    expect(isPin(' 123456 ')).toBe(true)
    expect(isPin('12345')).toBe(false)
    expect(isPin('1234567')).toBe(false)
    expect(isPin('12a456')).toBe(false)
    expect(isPin('')).toBe(false)
    expect(isPin(undefined)).toBe(false)
  })
})

describe("StarChat's answers to the signup", () => {
  it.each([
    [409, 'phone_number_in_use', 'phoneNumberInUse', null],
    [409, 'business_already_connected', 'businessAlreadyConnected', null],
    [422, 'code_exchange_failed', 'codeExchangeFailed', null],
    [422, 'number_not_in_account', 'numberNotInAccount', null],
    [422, 'pin_required', 'pinRequired', 'pin'],
    [502, 'subscribe_failed', 'subscribeFailed', 'retry'],
    [502, 'register_failed', 'registerFailed', 'retry'],
    [502, 'meta_unavailable', 'metaUnavailable', 'retry'],
    [503, 'not_configured', 'notConfigured', null]
  ])('%i %s is explained by %s', (status, code, key, next) => {
    expect(signupFailure(httpError(status, { code, detail: 'x' }))).toMatchObject({ key, next, status })
    // the same name under `error`, as the send route spells it
    expect(signupFailure(httpError(status, { error: code }))).toMatchObject({ key, next })
  })

  it('explains a 403, a 503 without a body, an unknown refusal and an unreachable server', () => {
    expect(signupFailure(httpError(403, ''))).toMatchObject({ key: 'forbidden', next: null })
    expect(signupFailure(httpError(403, { code: 'not_owner' }))).toMatchObject({ key: 'forbidden' })
    expect(signupFailure(httpError(503, null))).toMatchObject({ key: 'notConfigured' })
    expect(signupFailure(httpError(500, { code: 'internal_error' }))).toMatchObject({ key: 'unknown', status: 500, next: null })
    expect(signupFailure(httpError(400, 'Bad request'))).toMatchObject({ key: 'unknown', status: 400 })
    expect(signupFailure(new Error('Network Error'))).toMatchObject({ key: 'network', status: 0, next: 'retry' })
    expect(signupFailure(undefined)).toMatchObject({ key: 'network' })
  })

  it("relays Meta's own words when StarChat does", () => {
    expect(signupFailure(httpError(502, { code: 'register_failed', metaCode: 133005, metaError: 'Two-step PIN mismatch' })).detail)
      .toBe('Two-step PIN mismatch (133005)')
    expect(signupFailure(httpError(502, { code: 'register_failed', metaError: 'Temporarily unavailable' })).detail).toBe('Temporarily unavailable')
    expect(signupFailure(httpError(409, { code: 'phone_number_in_use' })).detail).toBe('')
  })
})

describe("StarChat's answers to a send", () => {
  it('explains the closed 24-hour window with the time of the last inbound message', () => {
    expect(sendFailure(httpError(409, { code: 'window_closed', lastInboundAt: 1765968000000 })))
      .toEqual({ key: 'windowClosed', lastInboundAt: 1765968000000, reason: '' })
    expect(sendFailure(httpError(409, { error: 'window_closed' }))).toEqual({ key: 'windowClosed', lastInboundAt: null, reason: '' })
    expect(sendFailure(httpError(409, { code: 'window_closed', lastInboundAt: null })).lastInboundAt).toBeNull()
  })

  it('explains a number that no longer serves, a refusal by Meta and anything else', () => {
    expect(sendFailure(httpError(400, { status: 'error', error: 'credentials_inactive' })).key).toBe('notConnected')
    expect(sendFailure(httpError(400, { status: 'error', error: 'credentials_not_found' })).key).toBe('notConnected')
    expect(sendFailure(httpError(400, { status: 'error', error: 'send_failed', metaCode: 131026, metaError: 'Message undeliverable' })))
      .toEqual({ key: 'refused', lastInboundAt: null, reason: 'Message undeliverable (131026)' })
    expect(sendFailure(httpError(500, 'boom'))).toEqual({ key: 'failed', lastInboundAt: null, reason: '' })
    expect(sendFailure(new Error('Network Error')).key).toBe('failed')
  })
})

describe('the history table', () => {
  it('announces one more page only when the page came back full', () => {
    expect(historyTotal(0, 10, 10)).toBe(11)
    expect(historyTotal(0, 10, 3)).toBe(3)
    expect(historyTotal(0, 10, 0)).toBe(0)
    expect(historyTotal(20, 10, 10)).toBe(31)
    expect(historyTotal(20, 10, 4)).toBe(24)
    expect(historyTotal(20, 10, 0)).toBe(20)
  })
})

describe("Meta's SDK", () => {
  function page () {
    const scripts = []
    const doc = {
      createElement: () => ({ remove: vi.fn() }),
      head: { appendChild: (el) => scripts.push(el) }
    }
    return { win: {}, doc, scripts }
  }

  it('loads once, initialises with the app and the Graph version, and resolves with FB', async () => {
    const { win, doc, scripts } = page()
    const settings = { appId: '10', graphVersion: 'v25.0' }
    const first = loadFacebookSdk(settings, { win, doc })
    const second = loadFacebookSdk(settings, { win, doc })
    expect(second).toBe(first)
    expect(scripts).toHaveLength(1)
    expect(scripts[0]).toMatchObject({ src: SDK_URL, async: true, crossOrigin: 'anonymous' })
    win.FB = { init: vi.fn() }
    win.fbAsyncInit()
    await expect(first).resolves.toBe(win.FB)
    expect(win.FB.init).toHaveBeenCalledWith({ appId: '10', autoLogAppEvents: false, xfbml: false, version: 'v25.0' })
  })

  it('rejects when the script is blocked, and tries again at the next call', async () => {
    const { win, doc, scripts } = page()
    const settings = { appId: '11', graphVersion: 'v25.0' }
    const blocked = loadFacebookSdk(settings, { win, doc })
    scripts[0].onerror()
    await expect(blocked).rejects.toThrow('facebook_sdk_unreachable')
    const again = loadFacebookSdk(settings, { win, doc })
    expect(again).not.toBe(blocked)
    expect(scripts).toHaveLength(2)
    win.FB = { init: vi.fn() }
    win.fbAsyncInit()
    await expect(again).resolves.toBe(win.FB)
  })

  it('rejects when the script never initialises', async () => {
    vi.useFakeTimers()
    const { win, doc } = page()
    const stuck = loadFacebookSdk({ appId: '12', graphVersion: 'v25.0' }, { win, doc, timeoutMs: 1000 })
    const outcome = expect(stuck).rejects.toThrow('facebook_sdk_timeout')
    await vi.advanceTimersByTimeAsync(1000)
    await outcome
    vi.useRealTimers()
  })
})

describe('a signup whose answer may have been lost', () => {
  it('is worth a status check after no answer or a 5xx, and not after an answer that refuses', () => {
    expect(signupMayHaveSucceeded(new Error('Network Error'))).toBe(true)
    expect(signupMayHaveSucceeded(httpError(500, ''))).toBe(true)
    expect(signupMayHaveSucceeded(httpError(502, { code: 'register_failed' }))).toBe(true)
    expect(signupMayHaveSucceeded(httpError(503, ''))).toBe(true)
    expect(signupMayHaveSucceeded(httpError(409, { code: 'phone_number_in_use' }))).toBe(false)
    expect(signupMayHaveSucceeded(httpError(422, { code: 'code_exchange_failed' }))).toBe(false)
    expect(signupMayHaveSucceeded(httpError(403, ''))).toBe(false)
  })

  it('is confirmed only by a status that says connected for the number the signup named', () => {
    const body = { phoneNumberId: '111' }
    expect(signupConfirmed({ connected: true, phoneNumberId: '111' }, body)).toBe(true)
    expect(signupConfirmed({ connected: true, phoneNumberId: '999' }, body)).toBe(false)
    expect(signupConfirmed({ connected: false, phoneNumberId: '111' }, body)).toBe(false)
    expect(signupConfirmed({ available: true }, body)).toBe(false)
    expect(signupConfirmed(null, body)).toBe(false)
  })
})

describe('the business card WhatsApp button state', () => {
  const offered = { available: true }
  it('is hidden unless the server offers the channel', () => {
    for (const status of [null, undefined, {}, { available: false }, { available: 'true' }, 'x'])
      expect(whatsappButtonState(status).kind).toBe('hidden')
  })
  it('connects where the plan allows and locks where it is below Starter', () => {
    expect(whatsappButtonState({ ...offered, connected: false, planAllowed: true }).kind).toBe('connect')
    expect(whatsappButtonState({ ...offered, connected: false }).kind).toBe('connect')
    expect(whatsappButtonState({ ...offered, connected: false, planAllowed: false }).kind).toBe('locked')
  })
  it('shows the number as connected, and as blocked when the plan fell below Starter', () => {
    expect(whatsappButtonState({ ...offered, connected: true, planAllowed: true, phoneNumber: '+39 1' }))
      .toEqual({ kind: 'connected', phoneNumber: '+39 1' })
    expect(whatsappButtonState({ ...offered, connected: true, planAllowed: false, phoneNumber: '+39 1' }))
      .toEqual({ kind: 'blocked', phoneNumber: '+39 1' })
  })
  it('keeps a number whose disconnection is pending accessible on any plan', () => {
    const status = { ...offered, connected: false, connectionStatus: 'disconnecting', phoneNumber: '+39 1' }
    expect(whatsappButtonState({ ...status, planAllowed: true }))
      .toEqual({ kind: 'held', phoneNumber: '+39 1', numberState: 'disconnecting' })
    expect(whatsappButtonState({ ...status, planAllowed: false }))
      .toEqual({ kind: 'held', phoneNumber: '+39 1', numberState: 'disconnecting' })
  })
  it('flags a number whose plan is below Starter, and only on an explicit false', () => {
    expect(planBlocksNumber({ planAllowed: false })).toBe(true)
    for (const status of [{ planAllowed: true }, {}, null]) expect(planBlocksNumber(status)).toBe(false)
  })
  it('maps the server refusal plan_required to its own message', () => {
    expect(signupFailure({ response: { status: 403, data: { code: 'plan_required' } } }).key).toBe('planRequired')
  })
})
