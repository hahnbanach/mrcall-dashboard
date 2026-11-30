import axios from 'axios'
import { PKCEUtils } from '@/utils/PKCE'

/**
 * Scopes a sign-in may request, and nothing else.
 *
 * Google exempts an authorization request whose scopes are a subset of
 * openid/email/profile from the "unverified app" screen, from the test user
 * list, and from the 7-day refresh token expiry. That exemption is evaluated
 * per request, so it survives only as long as the login asks for exactly these
 * three and nothing widens the set behind our back (see the note on
 * include_granted_scopes in GoogleSignIn.vue).
 */
export const SIGN_IN_SCOPES = ['openid', 'email', 'profile']

/**
 * Every scope this OAuth client is allowed to request, sign-in included.
 *
 * This is not documentation, it is a mirror: it must stay identical to the
 * scope list registered on the Google Auth Platform "Data access" page for
 * VUE_APP_GOOGLE_CLIENT_ID. Google shows the unverified-app screen whenever a
 * request carries a scope that is not registered there, even a scope that was
 * verified previously, so a scope reaching an authorization URL without being
 * on this list is a bug rather than a feature that needs enabling.
 *
 * Adding one here is the second half of a change whose first half happens in
 * the Google console. Doing only this half breaks every Google flow at once.
 * See docs/integration/google-oauth.md.
 */
export const ALLOWED_SCOPES = [
  ...SIGN_IN_SCOPES,
  'https://www.googleapis.com/auth/calendar'
]

/**
 * Reject an authorization before it leaves the browser if it asks for anything
 * outside ALLOWED_SCOPES.
 *
 * The skills configurator builds its scope list from whatever the backend
 * catalog declares, so without this check a backend change alone can put an
 * unregistered scope in front of a customer. The failure that produces is a
 * scary Google interstitial with no trace in our logs, which is close to
 * undiagnosable from a support ticket. Failing loudly here turns it into an
 * error we see in test.
 */
export function assertScopesAllowed(scopes, context) {
  const requested = Array.isArray(scopes) ? scopes : String(scopes || '').split(' ')
  const cleaned = requested.map(s => s.trim()).filter(Boolean)

  if (!cleaned.length) {
    throw new Error(`${context}: refusing to start an authorization with no scopes`)
  }

  const rejected = cleaned.filter(s => !ALLOWED_SCOPES.includes(s))
  if (rejected.length) {
    throw new Error(
      `${context}: scope not registered for this OAuth client: ${rejected.join(', ')}. ` +
      'Register it on the Google Auth Platform "Data access" page and add it to ' +
      'ALLOWED_SCOPES in src/utils/OAuth.js, in that order.'
    )
  }

  return cleaned.join(' ')
}


const SKILL_CONTEXT_KEY = 'oauthSkillContext'

export function skillOAuthContext(value) {
  if (value?.target === 'business') {
    if (value.provider !== 'google_calendar' || value.grantName !== '' ||
        !['businessId', 'ownerUid'].every(key => typeof value[key] === 'string' && value[key]) ||
        ['instanceId', 'phase', 'operationId'].some(key => value[key] !== undefined) ||
        typeof value.returnUrl !== 'string') throw new Error('invalid_business_oauth_context')
    const destination = new URL(value.returnUrl, window.location.origin)
    if (!value.returnUrl.startsWith('/') || value.returnUrl.startsWith('//') ||
        destination.origin !== window.location.origin || destination.pathname !== '/businessconfiguration' ||
        destination.username || destination.password || destination.hash ||
        destination.searchParams.get('id') !== value.businessId ||
        destination.searchParams.get('skillBusinessConnection') !== value.provider ||
        [...destination.searchParams.keys()].length !== 2) throw new Error('unsafe_business_oauth_return')
    const scopes = assertScopesAllowed(value.scopes, 'business-skill-oauth').split(' ').sort()
    if (!scopes.includes('https://www.googleapis.com/auth/calendar')) throw new Error('unsupported_skill_oauth_scope')
    return { provider: value.provider, businessId: value.businessId, grantName: '', target: 'business',
      ownerUid: value.ownerUid, returnUrl: destination.pathname + destination.search, scopes }
  }
  if (value?.target !== undefined) throw new Error('invalid_skill_oauth_target')
  if (!value || value.provider !== 'google_calendar' ||
      !['prefetch', 'during', 'final'].includes(value.phase) ||
      !['businessId', 'instanceId', 'ownerUid'].every(key => typeof value[key] === 'string' && value[key]) ||
      typeof value.grantName !== 'string' || typeof value.returnUrl !== 'string') {
    throw new Error('invalid_skill_oauth_context')
  }
  const destination = new URL(value.returnUrl, window.location.origin)
  if (!value.returnUrl.startsWith('/') || value.returnUrl.startsWith('//') ||
      destination.origin !== window.location.origin || destination.pathname !== '/businessconfiguration' ||
      destination.username || destination.password || destination.hash ||
      destination.searchParams.get('id') !== value.businessId ||
      destination.searchParams.get('skillPhase') !== value.phase ||
      destination.searchParams.get('skillInstance') !== value.instanceId) {
    throw new Error('unsafe_skill_oauth_return')
  }
  const scopes = assertScopesAllowed(value.scopes, 'skill-oauth').split(' ').sort()
  if (!scopes.includes('https://www.googleapis.com/auth/calendar')) throw new Error('unsupported_skill_oauth_scope')
  return { provider: value.provider, businessId: value.businessId, grantName: value.grantName,
    phase: value.phase, instanceId: value.instanceId, ownerUid: value.ownerUid,
    returnUrl: destination.pathname + destination.search, scopes }
}

async function contextDigest(context) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify(context)))
  return [...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2, '0')).join('')
}

const VERIFIER_KEY = 'codeVerifier'
const STATE_KEY = 'oauthState'

export const GoogleAuthFlow = {
  /**
   * Start an authorization: mint the PKCE verifier and the state, remember both,
   * and hand back what the authorization URL needs.
   *
   * The state is what ties the callback to this browser. Without it anyone can
   * feed our callback an authorization code of their own and the victim ends up
   * signed into the attacker's Google account, which is a login CSRF. Three
   * different screens start this flow, so it lives here rather than being
   * repeated in each of them.
   */
  async begin(context = null) {
    const codeVerifier = PKCEUtils.generateRandomString(128)
    const binding = context ? skillOAuthContext(context) : null
    const nonce = PKCEUtils.generateRandomString(32)
    const state = binding ? `skill.${nonce}.${await contextDigest(binding)}` : nonce
    localStorage.removeItem(SKILL_CONTEXT_KEY)
    localStorage.removeItem('oauthProvider')
    localStorage.removeItem('oauthReturnUrl')
    if (binding) localStorage.setItem(SKILL_CONTEXT_KEY, JSON.stringify(binding))
    localStorage.setItem(VERIFIER_KEY, codeVerifier)
    localStorage.setItem(STATE_KEY, state)
    return { state, codeChallenge: await PKCEUtils.generateCodeChallenge(codeVerifier) }
  },

  /**
   * Finish an authorization: check the returned state against the stored one and
   * give back the verifier. Throws if they disagree or either is missing, which
   * is the case a forged callback lands in.
   *
   * Both values are cleared whatever happens: they are single use, and leaving a
   * verifier behind would let a later forged callback reuse it.
   */
  consume(returnedState) {
    const codeVerifier = localStorage.getItem(VERIFIER_KEY)
    const expectedState = localStorage.getItem(STATE_KEY)
    localStorage.removeItem(VERIFIER_KEY)
    localStorage.removeItem(STATE_KEY)
    localStorage.removeItem(SKILL_CONTEXT_KEY)

    if (!codeVerifier) throw new Error('Missing code verifier: start the sign-in again')
    if (!expectedState) throw new Error('Missing authorization state: start the sign-in again')
    if (returnedState !== expectedState) throw new Error('Authorization state mismatch: the request did not come from this browser')
    return codeVerifier
  },

  async consumeWithContext(returnedState) {
    const storedContext = localStorage.getItem(SKILL_CONTEXT_KEY)
    const codeVerifier = this.consume(returnedState)
    if (!String(returnedState || '').startsWith('skill.')) {
      if (storedContext) throw new Error('unexpected_skill_oauth_context')
      return { codeVerifier, context: null }
    }
    if (!storedContext) throw new Error('missing_skill_oauth_context')
    const context = skillOAuthContext(JSON.parse(storedContext))
    if (String(returnedState).split('.').pop() !== await contextDigest(context)) {
      throw new Error('changed_skill_oauth_context')
    }
    return { codeVerifier, context }
  },

  /**
   * Trade the authorization code for tokens through the backend.
   *
   * The exchange used to happen here, in the browser, which meant shipping the
   * Google client secret in the bundle: vue-cli inlines every VUE_APP_* value, so
   * it was readable by anyone who loaded the app. Google's web client type needs
   * a secret at the token endpoint, so the exchange has to be server side and the
   * secret now lives only there.
   */
  async exchangeCode(code, codeVerifier) {
    const url = process.env.VUE_APP_STARCHAT_URL + '/mrcall/v1/mrcall0/oauth/google/token'
    const response = await axios.post(url, {
      code,
      codeVerifier,
      redirectUri: process.env.VUE_APP_GOOGLE_REDIRECT_URI
    }, { headers: { 'Content-type': 'application/json; charset=UTF-8' } })

    // Returned under the same names the Google endpoint used, so the callers that
    // destructure this keep working unchanged.
    return {
      access_token: response.data.accessToken,
      refresh_token: response.data.refreshToken,
      expires_in: response.data.expiresIn,
      scope: response.data.scope || '',
      token_type: response.data.tokenType,
      id_token: response.data.idToken
    }
  }
}

export const OAuthHelper = {
  // Four helpers used to live here: getGoogleCredentials, updateGoogleCredentials,
  // revokeAccess and revokeAllGoogleAccess. All four operated on the oauth.GOOGLE
  // record, which the sign-in stopped writing and StarChat stopped honouring, and
  // none had a caller. revokeAllGoogleAccess could not have worked in any case: it
  // called updateGoogleCredentials(user, null), which threw on a missing access
  // token before building a request.
  //
  // isTokenExpired went with them. Its one caller, the calendar store, used it to
  // decide whether a calendar counted as connected, which is not what it answers:
  // nothing client-side spends the access token, and StarChat refreshes on every
  // call from the refresh token alone. It was also unanswerable as written, reading
  // expiresAt while the server returns expirationTime.

  async getGoogleCalendarCredentials(user) {
    try {
      const headers = {
        "Content-type": "application/json; charset=UTF-8",
        "auth": user.accessToken
      }
      const url = process.env.VUE_APP_STARCHAT_URL + "/mrcall/v1/mrcall0/crm/customer/registry?id=" + user.uid
      const response = await axios.get(url, { headers })
      const cal = response.data?.data?.oauth?.GOOGLE_CALENDAR || null
      return cal
    } catch (error) {
      console.error('Failed to get Google Calendar credentials:', error)
      return null
    }
  },

  async updateGoogleCalendarCredentials(user, credentials, calendarId = null) {
    try {
      const headers = {
        "Content-type": "application/json; charset=UTF-8",
        "auth": user.accessToken
      }
      const url = process.env.VUE_APP_STARCHAT_URL + "/mrcall/v1/mrcall0/crm/customer/registry"

      if (!credentials) {
        // Disconnect: send null to signal the backend to revoke the provider
        const customerData = { oauth: { GOOGLE_CALENDAR: null } }
        await axios.put(url, customerData, { headers })
        return customerData
      }

      if (!credentials.accessToken) {
        throw new Error('Invalid OAuth credentials: missing access token')
      }

      const calendarData = { ...credentials }
      if (calendarId) {
        calendarData.calendarId = calendarId
      }

      const customerData = {
        oauth: {
          GOOGLE_CALENDAR: calendarData
        }
      }

      await axios.put(url, customerData, { headers })

      return customerData
    } catch (error) {
      console.error('Failed to store calendar credentials:', error)
      throw error
    }
  }

  // revokeAllGoogleAccess lived here too, with no callers, and it now could not
  // work at all: it revoked tokens it read from the endpoint, which no longer
  // returns any, and cleared them through helpers that are gone. Revoking a
  // customer's Google grant belongs on the server, which is the only side that
  // still holds the credential. Disconnecting a calendar is
  // updateGoogleCalendarCredentials(user, null) above.
}
