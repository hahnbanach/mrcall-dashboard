<template>
  <Toast/>
  <ConfirmDialog/>
  <ProgressBar v-if="loading" mode="indeterminate" style="height: .3em"/>

  <div class="whatsapp-cloud">
    <p class="title text-center mb-2 md:text-4xl text-3xl">{{ $t('components.whatsappCloud.title') }}</p>
    <p class="subtitle text-center mb-4">{{ $t('components.whatsappCloud.subtitle') }}</p>

    <!-- The status route could not be read -->
    <div v-if="view === 'failed'" class="whatsapp-cloud-panel insights-ui" data-testid="whatsapp-failed">
      <Message severity="error" :closable="false">{{ $t('components.whatsappCloud.loadFailed') }}</Message>
      <Button class="mt-3" :label="$t('components.whatsappCloud.retry')" icon="pi pi-refresh" outlined @click="loadStatus"/>
    </div>

    <!-- The server does not offer the channel -->
    <div v-else-if="view === 'unavailable'" class="whatsapp-cloud-panel insights-ui" data-testid="whatsapp-unavailable">
      <Message severity="info" :closable="false">
        <strong>{{ $t('components.whatsappCloud.unavailable.title') }}</strong>
        <div>{{ $t('components.whatsappCloud.unavailable.text') }}</div>
      </Message>
      <Button class="mt-3" :label="$t('components.whatsappCloud.backToBusinesses')" icon="pi pi-arrow-left" outlined
              @click="$router.push('/businesses')"/>
    </div>

    <div v-else-if="view === 'locked'" class="whatsapp-cloud-panel insights-ui">
      <Message severity="info" :closable="false">{{ $t('components.whatsappCloud.answer.planRequired') }}</Message>
      <Button class="mt-3" :label="$t('components.whatsappCloud.backToBusinesses')" icon="pi pi-arrow-left" outlined
              @click="$router.push('/businesses')"/>
    </div>

    <!-- No number yet: Meta's Embedded Signup -->
    <div v-else-if="view === 'connect'" class="whatsapp-cloud-panel insights-ui" data-testid="whatsapp-connect">
      <Card class="mb-4">
        <template #title>{{ $t('components.whatsappCloud.connect.title') }}</template>
        <template #content>
          <p>{{ $t('components.whatsappCloud.connect.subtitle') }}</p>
          <Message v-if="status.connectionStatus === 'pending'" severity="warn" :closable="false" class="mb-3">
            {{ $t('components.whatsappCloud.connect.pendingNote') }}
          </Message>
          <Message severity="info" :closable="false" class="mb-3" data-testid="whatsapp-payment">
            <strong>{{ $t('components.whatsappCloud.connect.paymentTitle') }}</strong>
            <div>{{ $t('components.whatsappCloud.connect.payment') }}</div>
          </Message>

          <Message v-if="sdkState === 'blocked'" severity="error" :closable="false" class="mb-3" data-testid="whatsapp-sdk-blocked">
            {{ $t('components.whatsappCloud.connect.sdkBlocked') }}
          </Message>
          <Message v-if="phase === 'window'" severity="info" :closable="false" class="mb-3">
            {{ $t('components.whatsappCloud.connect.waiting') }}
          </Message>
          <Message v-if="phase === 'posting'" severity="info" :closable="false" class="mb-3">
            {{ $t('components.whatsappCloud.connect.finishing') }}
          </Message>

          <Message v-if="notice" :severity="notice.severity" :closable="false" class="mb-3" data-testid="whatsapp-notice">
            <div>{{ notice.text }}</div>
            <div v-if="notice.detail" class="whatsapp-cloud-detail">{{ notice.detail }}</div>
            <div v-if="notice.diagnostic" class="mt-2" data-testid="whatsapp-diagnostic">
              <div class="whatsapp-cloud-detail">{{ $t("components.whatsappCloud.outcome.diagnosticHint") }}</div>
              <pre class="whatsapp-cloud-diagnostic">{{ notice.diagnostic }}</pre>
            </div>
            <Button v-if="notice.next === 'retry'" class="mt-2" size="small" outlined icon="pi pi-refresh" data-testid="whatsapp-retry"
                    :label="$t('components.whatsappCloud.retry')" :disabled="phase !== 'idle'" @click="postSignup()"/>
            <Button v-if="notice.next === 'pin'" class="mt-2" size="small" outlined icon="pi pi-lock"
                    :label="$t('components.whatsappCloud.pin.title')" :disabled="phase !== 'idle'" @click="openPinDialog(false)"/>
          </Message>

          <Button
              data-testid="whatsapp-connect-button"
              :label="sdkState === 'loading' ? $t('components.whatsappCloud.connect.preparing') : $t('components.whatsappCloud.connect.button')"
              icon="pi pi-whatsapp"
              :loading="phase !== 'idle'"
              :disabled="sdkState !== 'ready' || phase !== 'idle'"
              @click="startSignup"
          />
          <Button v-if="sdkState === 'blocked'" class="ml-2" :label="$t('components.whatsappCloud.retry')" icon="pi pi-refresh"
                  outlined @click="prepareSdk"/>
        </template>
      </Card>
    </div>

    <!-- A number is held for this business -->
    <div v-else-if="view === 'number'" class="whatsapp-cloud-panel insights-ui" data-testid="whatsapp-number">
      <Card class="mb-4">
        <template #title>{{ $t('components.whatsappCloud.status.title') }}</template>
        <template #content>
          <div class="flex flex-column gap-3">
            <div class="flex align-items-center gap-2">
              <Tag :severity="stateSeverity" :value="$t('components.whatsappCloud.status.' + numberState)" data-testid="whatsapp-state"/>
            </div>
            <Message v-if="planBlocked" severity="warn" :closable="false" data-testid="whatsapp-plan-notice">
              <strong>{{ $t('components.whatsappCloud.planNotice.title') }}</strong>
              <div>{{ $t('components.whatsappCloud.planNotice.text') }}</div>
            </Message>
            <Message v-if="numberState !== 'connected'" severity="warn" :closable="false">
              {{ $t('components.whatsappCloud.status.' + numberState + 'Text') }}
            </Message>
            <div v-if="status.phoneNumber" class="flex align-items-center gap-2">
              <strong>{{ $t('components.whatsappCloud.status.phoneNumber') }}:</strong>
              <span data-testid="whatsapp-phone">{{ status.phoneNumber }}</span>
            </div>
            <div v-if="status.displayName" class="flex align-items-center gap-2">
              <strong>{{ $t('components.whatsappCloud.status.displayName') }}:</strong>
              <span>{{ status.displayName }}</span>
            </div>
            <div v-if="status.qualityRating" class="flex align-items-center gap-2">
              <strong>{{ $t('components.whatsappCloud.status.qualityRating') }}:</strong>
              <Tag :severity="qualitySeverity" :value="qualityLabel"/>
            </div>
            <Message severity="info" :closable="false">
              <strong>{{ $t('components.whatsappCloud.connect.paymentTitle') }}</strong>
              <div>{{ $t('components.whatsappCloud.connect.payment') }}</div>
            </Message>
          </div>
          <div class="mt-4">
            <Button
                data-testid="whatsapp-disconnect"
                :label="$t('components.whatsappCloud.disconnect.button')"
                icon="pi pi-times"
                severity="danger"
                outlined
                :loading="disconnecting"
                @click="confirmDisconnect"
            />
          </div>
        </template>
      </Card>

      <!-- Send a message: only while the number serves -->
      <Card v-if="numberState === 'connected'" class="mb-4">
        <template #title>{{ $t('components.whatsappCloud.send.title') }}</template>
        <template #content>
          <div class="flex flex-column gap-3">
            <div class="flex flex-column gap-2">
              <label for="whatsapp-send-to">{{ $t('components.whatsappCloud.send.recipient') }}</label>
              <InputText id="whatsapp-send-to" v-model="sendForm.to" placeholder="+39..."/>
            </div>
            <SelectButton v-model="sendForm.type" :options="messageTypes" optionLabel="label" optionValue="value" :allowEmpty="false"/>
            <div v-if="sendForm.type === 'text'" class="flex flex-column gap-2">
              <label for="whatsapp-send-text">{{ $t('components.whatsappCloud.send.text') }}</label>
              <Textarea id="whatsapp-send-text" v-model="sendForm.text" rows="3"/>
            </div>
            <template v-else>
              <div class="flex flex-column gap-2">
                <label for="whatsapp-send-template">{{ $t('components.whatsappCloud.send.templateName') }}</label>
                <InputText id="whatsapp-send-template" v-model="sendForm.templateName"/>
              </div>
              <div class="flex flex-column gap-2">
                <label for="whatsapp-send-language">{{ $t('components.whatsappCloud.send.templateLanguage') }}</label>
                <InputText id="whatsapp-send-language" v-model="sendForm.templateLanguage" placeholder="en_US"/>
              </div>
            </template>
            <Message v-if="sendNotice" severity="warn" :closable="false" data-testid="whatsapp-send-notice">{{ sendNotice }}</Message>
            <div>
              <Button
                  data-testid="whatsapp-send"
                  :label="$t('components.whatsappCloud.send.button')"
                  icon="pi pi-send"
                  :loading="sending"
                  :disabled="!canSend"
                  @click="sendMessage"
              />
            </div>
          </div>
        </template>
      </Card>
    </div>

    <!-- Message history: kept by StarChat whether or not a number is connected now -->
    <div v-if="showHistory" class="whatsapp-cloud-panel insights-ui" data-testid="whatsapp-history">
      <Card>
        <template #title>{{ $t('components.whatsappCloud.history.title') }}</template>
        <template #content>
          <div class="flex align-items-center gap-2 mb-3">
            <IconField>
              <InputIcon class="pi pi-search"/>
              <InputText
                  v-model="contactFilter"
                  :placeholder="$t('components.whatsappCloud.history.filterByContact')"
                  @keyup.enter="applyFilter"
              />
            </IconField>
            <Button :label="$t('components.whatsappCloud.history.refresh')" icon="pi pi-refresh" outlined @click="loadMessages"/>
          </div>
          <Message v-if="messagesFailed" severity="error" :closable="false" class="mb-3">
            {{ $t('components.whatsappCloud.history.loadFailed') }}
          </Message>
          <DataTable
              :value="messages"
              :loading="loadingMessages"
              :paginator="true"
              :rows="pageSize"
              :first="firstRow"
              :totalRecords="totalMessages"
              :lazy="true"
              dataKey="wamid"
              stripedRows
              @page="onPage"
          >
            <template #empty>{{ $t('components.whatsappCloud.history.empty') }}</template>
            <Column field="direction" :header="$t('components.whatsappCloud.history.direction')" style="width: 9rem;">
              <template #body="slotProps">
                <i :class="slotProps.data.direction === 'inbound' ? 'pi pi-arrow-down-left' : 'pi pi-arrow-up-right'" aria-hidden="true"></i>
                {{ directionLabel(slotProps.data.direction) }}
              </template>
            </Column>
            <Column field="contactNumber" :header="$t('components.whatsappCloud.history.contact')">
              <template #body="slotProps">
                <div v-if="slotProps.data.contactName">{{ slotProps.data.contactName }}</div>
                <div>{{ contactNumberLabel(slotProps.data.contactNumber) }}</div>
              </template>
            </Column>
            <Column field="messageType" :header="$t('components.whatsappCloud.history.type')" style="width: 8rem;"/>
            <Column field="text" :header="$t('components.whatsappCloud.history.message')">
              <template #body="slotProps">
                <span class="whatsapp-cloud-text">{{ slotProps.data.text }}</span>
              </template>
            </Column>
            <Column field="status" :header="$t('components.whatsappCloud.history.status')" style="width: 10rem;">
              <template #body="slotProps">
                <div>{{ statusLabel(slotProps.data.status) }}</div>
                <div v-if="slotProps.data.errorTitle" class="whatsapp-cloud-detail">
                  {{ slotProps.data.errorTitle }}<template v-if="slotProps.data.errorCode"> ({{ slotProps.data.errorCode }})</template>
                </div>
              </template>
            </Column>
            <Column field="createdAt" :header="$t('components.whatsappCloud.history.date')" style="width: 12rem;">
              <template #body="slotProps">{{ formatTimestamp(slotProps.data.createdAt) }}</template>
            </Column>
          </DataTable>
        </template>
      </Card>
    </div>
  </div>

  <!-- The number's existing two-step verification PIN, asked for by the server -->
  <Dialog v-model:visible="pinDialog" modal class="insights-ui" :header="$t('components.whatsappCloud.pin.title')" :style="{ width: '26rem' }"
          :closable="phase === 'idle'" :closeOnEscape="phase === 'idle'" @hide="onPinDialogHidden">
    <p>{{ $t('components.whatsappCloud.pin.text') }}</p>
    <Message v-if="pinRejected" severity="error" :closable="false" class="mb-3" data-testid="whatsapp-pin-rejected">
      {{ $t('components.whatsappCloud.pin.rejected') }}
    </Message>
    <div class="flex flex-column gap-2">
      <label for="whatsapp-pin">{{ $t('components.whatsappCloud.pin.label') }}</label>
      <InputText id="whatsapp-pin" v-model="pin" inputmode="numeric" autocomplete="off" maxlength="6" data-testid="whatsapp-pin"
                 @keyup.enter="submitPin"/>
      <small v-if="pin && !pinValid" class="whatsapp-cloud-detail">{{ $t('components.whatsappCloud.pin.invalid') }}</small>
    </div>
    <template #footer>
      <Button :label="$t('components.whatsappCloud.pin.cancel')" text :disabled="phase !== 'idle'" @click="pinDialog = false"/>
      <Button :label="$t('components.whatsappCloud.pin.confirm')" icon="pi pi-check" :loading="phase === 'posting'"
              :disabled="!pinValid || phase !== 'idle'" data-testid="whatsapp-pin-submit" @click="submitPin"/>
    </template>
  </Dialog>
</template>

<script>
import { useToast } from "primevue/usetoast";
import { useConfirm } from "primevue/useconfirm";
import WhatsappCloud from "@/utils/WhatsappCloud";
import {
  channelAvailable, signupSettings, loadFacebookSdk, launchEmbeddedSignup, signupRequest, signupFailure, signupMayHaveSucceeded, signupConfirmed,
  sendFailure, historyTotal, isPin, planBlocksNumber
} from "@/utils/WhatsappSignup";
import { isSessionEnded } from "@/firebase/session";

/**
 * The WhatsApp page of one business (`/whatsapp-cloud?id=<businessId>`): connect a number through Meta's Embedded
 * Signup, see the connected number and disconnect it, send a message, read the message history.
 *
 * Everything the page may do comes from StarChat's status route: whether the channel exists on this server
 * (`available`), the Meta app and configuration the signup uses, and the business's number. A server that does not
 * say `available: true` gets the notice and nothing else: no Facebook script is loaded and no button is drawn. The
 * flow itself, and the reading of the server's answers, live in src/utils/WhatsappSignup.js.
 *
 * The panels and the dialog carry `insights-ui` (src/assets/style/insights.less): the dashboard's global button rule
 * paints every button solid blue, and under that class an outlined, text or danger button looks as PrimeVue means
 * it, and a paragraph is body text.
 */
const QUALITY_SEVERITY = { GREEN: "success", YELLOW: "warn", RED: "danger" };
// The states in which a number is held for the business without serving; `pending` is an unfinished signup and
// belongs to the connect view, which completes it.
const HELD_STATES = ["restricted", "disconnecting"];
const KNOWN_STATUSES = ["sent", "delivered", "read", "failed", "received"];

export default {
  name: "WhatsappCloudApi",
  setup() {
    return { toast: useToast(), confirm: useConfirm() };
  },
  data() {
    return {
      businessId: this.$route.query?.id || this.$route.query?.businessId || "",
      loading: true,
      loadFailed: false,
      status: null,
      // Meta's SDK: 'idle' until the connect view needs it, then 'loading', 'ready' or 'blocked'
      sdkState: "idle",
      // the signup: 'idle', 'window' while Meta's window is open, 'posting' while StarChat completes it
      phase: "idle",
      notice: null,
      pinDialog: false,
      pin: "",
      pinRejected: false,
      disconnecting: false,
      sending: false,
      sendNotice: "",
      sendForm: { to: "", type: "text", text: "", templateName: "", templateLanguage: "" },
      contactFilter: "",
      messages: [],
      messagesFailed: false,
      loadingMessages: false,
      totalMessages: 0,
      firstRow: 0,
      pageSize: 10
    };
  },
  computed: {
    /** A held number whose business is below the Starter plan: kept, but the assistant does not answer on it. */
    planBlocked() {
      return planBlocksNumber(this.status);
    },
    user() {
      return this.$store.state.user;
    },
    available() {
      return channelAvailable(this.status);
    },
    settings() {
      return signupSettings(this.status);
    },
    numberState() {
      if (!this.status) return "";
      if (this.status.connected === true) return "connected";
      return HELD_STATES.includes(this.status.connectionStatus) ? this.status.connectionStatus : "";
    },
    view() {
      if (this.loadFailed) return "failed";
      if (!this.status) return "loading";
      if (!this.available) return "unavailable";
      if (this.numberState) return "number";
      if (this.planBlocked) return "locked";
      return this.settings ? "connect" : "unavailable";
    },
    showHistory() {
      if (this.view === "number") return true;
      return this.view === "connect" && (this.messages.length > 0 || this.firstRow > 0 || Boolean(this.contactFilter));
    },
    stateSeverity() {
      return this.numberState === "connected" ? "success" : "warn";
    },
    qualitySeverity() {
      return QUALITY_SEVERITY[this.status.qualityRating] || "secondary";
    },
    qualityLabel() {
      const rating = this.status.qualityRating;
      const known = Boolean(QUALITY_SEVERITY[rating]) || rating === "UNKNOWN";
      return known ? this.$t("components.whatsappCloud.status.quality." + rating) : rating;
    },
    messageTypes() {
      return [
        { label: this.$t("components.whatsappCloud.send.typeText"), value: "text" },
        { label: this.$t("components.whatsappCloud.send.typeTemplate"), value: "template" }
      ];
    },
    canSend() {
      if (this.sending || !this.sendForm.to.trim()) return false;
      return this.sendForm.type === "text" ? Boolean(this.sendForm.text.trim()) : Boolean(this.sendForm.templateName.trim());
    },
    pinValid() {
      return isPin(this.pin);
    }
  },
  created() {
    // Outside the reactive state: the SDK object and the running flow are not data to render, and Vue must not wrap them.
    this.fb = null;
    this.running = null;
    this.signupBody = null;
    if (!this.businessId) {
      this.$router.replace("/businesses");
      return;
    }
    this.loadStatus();
  },
  beforeUnmount() {
    if (this.running) this.running.cancel();
  },
  methods: {
    async loadStatus() {
      this.loading = true;
      this.loadFailed = false;
      try {
        this.status = (await WhatsappCloud.getStatus(this.user, this.businessId)) || {};
      } catch (error) {
        if (isSessionEnded(error)) return;
        console.error("WhatsApp status failed:", error);
        this.status = null;
        this.loadFailed = true;
        return;
      } finally {
        this.loading = false;
      }
      if (this.view === "connect") this.prepareSdk();
      if (this.view === "connect" || this.view === "number") await this.loadMessages();
    },
    /** Meta's SDK, loaded when the connect view is drawn so that the click can open the window at once. */
    async prepareSdk() {
      if (!this.settings || this.sdkState === "loading" || this.sdkState === "ready") return;
      this.sdkState = "loading";
      try {
        this.fb = await loadFacebookSdk(this.settings);
        this.sdkState = "ready";
      } catch (error) {
        console.error("Facebook SDK failed:", error);
        this.sdkState = "blocked";
      }
    },
    /**
     * The click. Nothing is awaited before `launchEmbeddedSignup` has called FB.login: the browser opens Meta's window
     * only inside the gesture.
     */
    startSignup() {
      if (!this.fb || !this.settings || this.phase !== "idle") return;
      this.notice = null;
      this.signupBody = null;
      this.phase = "window";
      this.running = launchEmbeddedSignup({ FB: this.fb, configId: this.settings.configId });
      this.running.promise.then((result) => this.onSignupOutcome(result));
    },
    async onSignupOutcome(result) {
      this.running = null;
      if (result.outcome === "abandoned") return;
      if (result.outcome !== "finished") {
        this.phase = "idle";
        this.notice = this.outcomeNotice(result);
        return;
      }
      this.phase = "idle";
      this.signupBody = signupRequest(this.businessId, result);
      await this.postSignup();
    },
    /** What Meta's window ended with, when it did not end with a number and a code. */
    outcomeNotice(result) {
      const t = (key, values) => this.$t("components.whatsappCloud.outcome." + key, values || {});
      switch (result.outcome) {
        case "cancelled":
          return { severity: "warn", text: result.step ? t("cancelled", { step: result.step }) : t("cancelledNoStep") };
        case "meta_error":
          return {
            severity: "error",
            text: result.message ? t("metaError", { message: result.message }) : t("metaErrorNoMessage"),
            detail: result.reference ? t("metaReference", { reference: result.reference }) : "",
            diagnostic: result.diagnostic
          };
        case "no_code": return { severity: "warn", text: t("noCode"), diagnostic: result.diagnostic };
        case "no_session": return { severity: "error", text: t("noSession"), diagnostic: result.diagnostic };
        case "no_number": return { severity: "warn", text: t("noNumber"), diagnostic: result.diagnostic };
        case "account_only": return { severity: "warn", text: t("accountOnly"), diagnostic: result.diagnostic };
        case "business_app_number": return { severity: "warn", text: t("businessAppNumber"), diagnostic: result.diagnostic };
        default: return { severity: "error", text: t("sdkError"), diagnostic: result.diagnostic };
      }
    },
    /**
     * Posts the finished signup to StarChat; with `existingPin`, the same request and the number's PIN. The body is
     * kept until the server accepts it or refuses it for good, so that a retry or a PIN resends exactly it: the
     * code inside is spent at the first exchange, and the server resumes from the row it kept.
     */
    async postSignup(existingPin) {
      if (!this.signupBody || this.phase !== "idle") return;
      if (existingPin) this.signupBody = { ...this.signupBody, existingPin };
      this.phase = "posting";
      this.notice = null;
      try {
        await WhatsappCloud.signup(this.user, this.signupBody);
      } catch (error) {
        if (isSessionEnded(error)) {
          this.phase = "idle";
          return;
        }
        console.error("WhatsApp signup failed:", error?.response?.status, error?.response?.data?.code);
        // The answer may have been lost after the server connected the number: ask before showing a failure.
        let confirmed = false;
        if (signupMayHaveSucceeded(error)) {
          try {
            confirmed = signupConfirmed(await WhatsappCloud.getStatus(this.user, this.businessId), this.signupBody);
          } catch (statusError) {
            console.error("WhatsApp status after a failed signup failed:", statusError);
          }
        }
        if (confirmed) {
          this.signupBody = null;
          this.pinDialog = false;
          this.phase = "idle";
          this.toast.add({ severity: "success", summary: this.$t("components.whatsappCloud.answer.connected"), life: 5000 });
          await this.loadStatus();
          return;
        }
        this.phase = "idle";
        const failure = signupFailure(error);
        if (failure.next === "pin") {
          this.openPinDialog(Boolean(existingPin));
          return;
        }
        if (!failure.next) this.signupBody = null;
        this.notice = {
          severity: "error",
          text: this.$t("components.whatsappCloud.answer." + failure.key, { status: failure.status }),
          detail: failure.detail ? this.$t("components.whatsappCloud.answer.metaDetail", { detail: failure.detail }) : "",
          next: failure.next
        };
        this.pinDialog = false;
        return;
      }
      this.signupBody = null;
      this.pinDialog = false;
      this.phase = "idle";
      this.toast.add({ severity: "success", summary: this.$t("components.whatsappCloud.answer.connected"), life: 5000 });
      await this.loadStatus();
    },
    openPinDialog(rejected) {
      this.pinRejected = rejected;
      this.pin = "";
      this.notice = null;
      this.pinDialog = true;
    },
    submitPin() {
      if (!this.pinValid || this.phase !== "idle") return;
      this.postSignup(this.pin.trim());
    },
    /** The dialog closed without a PIN while the server still waits for one: say so, with the way back in. */
    onPinDialogHidden() {
      if (this.signupBody && this.phase === "idle" && !this.notice) {
        this.notice = { severity: "warn", text: this.$t("components.whatsappCloud.answer.pinRequired"), next: "pin" };
      }
    },
    confirmDisconnect() {
      this.confirm.require({
        header: this.$t("components.whatsappCloud.disconnect.confirmTitle"),
        message: this.$t("components.whatsappCloud.disconnect.confirmMessage", { number: this.status.phoneNumber || this.status.phoneNumberId || "" }),
        icon: "pi pi-exclamation-triangle",
        acceptClass: "p-button-danger",
        acceptLabel: this.$t("components.whatsappCloud.disconnect.accept"),
        rejectLabel: this.$t("components.whatsappCloud.disconnect.reject"),
        accept: () => this.disconnect(),
        reject: () => {}
      });
    },
    async disconnect() {
      this.disconnecting = true;
      try {
        await WhatsappCloud.revokeCredentials(this.user, this.businessId);
        this.toast.add({ severity: "success", summary: this.$t("components.whatsappCloud.disconnect.done"), life: 4000 });
      } catch (error) {
        if (isSessionEnded(error)) return;
        console.error("WhatsApp disconnect failed:", error);
        // 502: Meta did not confirm, and StarChat keeps the number held rather than pretend it is released.
        const key = error?.response?.status === 502 ? "metaFailed" : "failed";
        this.toast.add({ severity: "error", summary: this.$t("components.whatsappCloud.disconnect." + key), life: 8000 });
      } finally {
        this.disconnecting = false;
      }
      await this.loadStatus();
    },
    async sendMessage() {
      if (!this.canSend) return;
      this.sending = true;
      this.sendNotice = "";
      const payload = { businessId: this.businessId, to: this.sendForm.to.replace(/[\s()-]/g, ""), type: this.sendForm.type };
      if (this.sendForm.type === "text") {
        payload.text = this.sendForm.text;
      } else {
        payload.templateName = this.sendForm.templateName.trim();
        if (this.sendForm.templateLanguage.trim()) payload.templateLanguage = this.sendForm.templateLanguage.trim();
      }
      try {
        await WhatsappCloud.sendMessage(this.user, payload);
        this.toast.add({ severity: "success", summary: this.$t("components.whatsappCloud.send.sent"), life: 3000 });
        this.sendForm.text = "";
      } catch (error) {
        if (isSessionEnded(error)) return;
        console.error("WhatsApp send failed:", error);
        const failure = sendFailure(error);
        if (failure.key === "windowClosed") {
          // Stays on the page beside the form: it tells the customer what to do instead.
          this.sendNotice = failure.lastInboundAt
            ? this.$t("components.whatsappCloud.send.windowClosed", { date: this.formatTimestamp(failure.lastInboundAt) })
            : this.$t("components.whatsappCloud.send.windowClosedNever");
        } else {
          this.toast.add({
            severity: "error",
            summary: this.$t("components.whatsappCloud.send." + failure.key, { reason: failure.reason }),
            life: 8000
          });
        }
      } finally {
        this.sending = false;
      }
      // also after a refusal: StarChat writes a message Meta refused to the history, as failed
      await this.loadMessages();
    },
    applyFilter() {
      this.firstRow = 0;
      this.loadMessages();
    },
    async loadMessages() {
      this.loadingMessages = true;
      this.messagesFailed = false;
      try {
        const data = await WhatsappCloud.getMessages(this.user, {
          businessId: this.businessId,
          contact: this.contactFilter.trim() || undefined,
          limit: this.pageSize,
          offset: this.firstRow
        });
        const rows = Array.isArray(data?.messages) ? data.messages : [];
        this.messages = rows;
        this.totalMessages = historyTotal(this.firstRow, this.pageSize, rows.length);
      } catch (error) {
        if (isSessionEnded(error)) return;
        console.error("WhatsApp messages failed:", error);
        this.messages = [];
        this.totalMessages = 0;
        this.messagesFailed = true;
      } finally {
        this.loadingMessages = false;
      }
    },
    onPage(event) {
      this.firstRow = event.first;
      this.loadMessages();
    },
    directionLabel(direction) {
      return direction === "inbound" || direction === "outbound" ? this.$t("components.whatsappCloud.history." + direction) : direction;
    },
    contactNumberLabel(number) {
      if (!number) return this.$t("components.whatsappCloud.history.noNumber");
      return /^\d+$/.test(number) ? "+" + number : number;
    },
    statusLabel(status) {
      return KNOWN_STATUSES.includes(status) ? this.$t("components.whatsappCloud.history.statuses." + status) : status || "";
    },
    formatTimestamp(ms) {
      if (!ms) return "";
      return new Date(ms).toLocaleString(this.$i18n.locale);
    }
  }
};
</script>

<style lang="less" scoped>
@import '../assets/style/colors';
@import '../assets/style/fonts';

.whatsapp-cloud {
  padding: 1rem;
  max-width: 72rem;
  margin: 0 auto;
}
.whatsapp-cloud-panel {
  margin-bottom: 1.5rem;
}
.whatsapp-cloud-detail {
  font-size: 0.85em;
  opacity: 0.8;
}
.whatsapp-cloud-diagnostic {
  margin: 0.25rem 0 0;
  font-size: 0.8em;
  white-space: pre-wrap;
  word-break: break-all;
  user-select: all;
}
.whatsapp-cloud-text {
  white-space: pre-wrap;
  word-break: break-word;
}
</style>
