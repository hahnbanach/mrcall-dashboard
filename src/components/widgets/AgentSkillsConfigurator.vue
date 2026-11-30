<script setup>
import { ref, watch, onMounted, computed, nextTick } from 'vue';
import { useI18n } from "vue-i18n";
import { useStore } from "vuex";
import agentSkillsUtils from "@/utils/AgentSkills";
import { GoogleAuthFlow, assertScopesAllowed } from '@/utils/OAuth';
import { useToast } from "primevue/usetoast";
import TupleVariable from "./TupleVariable.vue";

const { t, locale } = useI18n();
const toast = useToast();
const store = useStore();

const props = defineProps({
  modelValue: { type: [String, Object], default: '{}' },
  businessId: { type: String, default: '' },
  disabled: { type: Boolean, default: false },
  focusTarget: { type: Object, default: null }
});
const emit = defineEmits(['update:modelValue']);

const PHASES = ['prefetch', 'during', 'final'];

const availableSkills = ref([]);
const config = ref({ prefetch: [], during: [], final: [] });
const loading = ref(false);
const expandedPhases = ref({ prefetch: false, during: false, final: false });
const addSkillSelection = ref({ prefetch: null, during: null, final: null });

// Parse initial value
watch(() => props.modelValue, (newVal) => {
  const parsed = agentSkillsUtils.parseConfig(newVal);
  if (JSON.stringify(parsed) !== JSON.stringify(config.value)) {
    config.value = parsed;
  }
}, { immediate: true });

// Emit on config change
watch(() => config.value, (newVal) => {
  emit('update:modelValue', agentSkillsUtils.serializeConfig(newVal));
}, { deep: true });

onMounted(async () => {
  loading.value = true;
  const user = store.state.user;
  if (user) {
    availableSkills.value = await agentSkillsUtils.getAvailableSkills(user, props.businessId);
  }
  loading.value = false;
  await checkOAuthStatus();
  await focusSavedTarget();
});

const phaseInfo = computed(() => ({
  prefetch: { label: t('widgets.agentSkills.phasePrefetch'), hint: t('widgets.agentSkills.phasePrefetchHint'), icon: 'pi pi-download', color: '#3b82f6' },
  during: { label: t('widgets.agentSkills.phaseDuring'), hint: t('widgets.agentSkills.phaseDuringHint'), icon: 'pi pi-phone', color: '#22c55e' },
  final: { label: t('widgets.agentSkills.phaseFinal'), hint: t('widgets.agentSkills.phaseFinalHint'), icon: 'pi pi-upload', color: '#f59e0b' }
}));

const currentLang = computed(() => {
  return (locale.value || 'en-US').split('-')[0];
});

function togglePhase(phase) {
  expandedPhases.value[phase] = !expandedPhases.value[phase];
}

function phaseEntryCount(phase) {
  return agentSkillsUtils.phaseEntryCount(config.value, phase);
}

function getPhaseEntries(phase) {
  return config.value[phase] || [];
}

function addableSkillsForPhase(phase) {
  return agentSkillsUtils.getAddableSkills(availableSkills.value, config.value, phase);
}

function addableSkillOptions(phase) {
  return addableSkillsForPhase(phase).map(skill => {
    const isMulti = agentSkillsUtils.isMultiInstance(skill);
    const alreadyInPhase = (config.value[phase] || []).some(e => e.skill === skill.name);
    let label = agentSkillsUtils.skillDisplayName(skill.name);
    if (isMulti && alreadyInPhase) {
      label += ` (${t('widgets.agentSkills.addAnother')})`;
    }
    return { label, value: skill.name };
  });
}

function onAddSkill(phase) {
  const skillName = addSkillSelection.value[phase];
  if (!skillName) return;
  const skillObj = agentSkillsUtils.findSkill(availableSkills.value, skillName);
  if (!skillObj) return;
  config.value = agentSkillsUtils.addSkillToPhase(config.value, skillObj, phase);
  addSkillSelection.value[phase] = null;
}

function removeEntry(phase, index) {
  if (props.disabled) return;
  config.value = agentSkillsUtils.removeFromPhase(config.value, phase, index);
}

function getSkillObj(skillName) {
  return agentSkillsUtils.findSkill(availableSkills.value, skillName);
}

function isOrphanedEntry(entry) {
  return !getSkillObj(entry.skill);
}

function instanceLabel(entry, phase) {
  const skillObj = getSkillObj(entry.skill);
  if (!skillObj) return agentSkillsUtils.skillDisplayName(entry.skill) + ' (unavailable)';
  const phaseEntries = getPhaseEntries(phase);
  return agentSkillsUtils.instanceDisplayLabel(skillObj, entry, phaseEntries);
}

function getFields(entry) {
  const skillObj = getSkillObj(entry.skill);
  return skillObj ? agentSkillsUtils.getSkillFields(skillObj) : [];
}

function getFieldValue(entry, fieldKey) {
  // Params first, then the entry itself, which is the order the runtime reads these in
  // (`AGENT_SKILL:prefetch.sc`). `inject` lived on the entry before it was a declared field, so an
  // instance configured then would otherwise show the default while running on its stored value.
  if (entry.params && entry.params[fieldKey] !== undefined) return entry.params[fieldKey];
  if (entry[fieldKey] !== undefined) return entry[fieldKey];
  return '';
}

function setFieldValue(phase, index, fieldKey, value) {
  if (props.disabled) return;
  config.value = agentSkillsUtils.updateEntryParam(config.value, phase, index, fieldKey, value);
}

function getFieldLabel(field) {
  if (field.labels) {
    // `*` is the default across the localized maps of this system, and it sits above `en`.
    const labels = field.labels[currentLang.value] || field.labels['*'] || field.labels['en'] || {};
    return labels.label || field.key;
  }
  return field.key;
}

function getFieldHint(field) {
  if (field.labels) {
    // `*` is the default across the localized maps of this system, and it sits above `en`.
    const labels = field.labels[currentLang.value] || field.labels['*'] || field.labels['en'] || {};
    return labels.hint || '';
  }
  return '';
}

/**
 * What goes INSIDE an empty box, which is not the hint.
 *
 * The hint is already rendered under the control, and these hints are long: every prompt field
 * carries the whole %%var%% syntax in its own, some 660 characters of it, so the same paragraph
 * appeared twice on one screen. Greyed out inside the textbox it reads as an example the user is
 * meant to follow rather than as help they have already read, and it is neither.
 *
 * A placeholder is an example of a VALUE. The only example this schema carries is the field's own
 * default, and a field without one shows an empty box, which is the honest thing for a box nobody
 * has filled in.
 */
function getFieldPlaceholder(field) {
  return field.default === undefined || field.default === null ? '' : String(field.default);
}

function skillDescription(entry) {
  const skillObj = getSkillObj(entry.skill);
  if (!skillObj) return '';
  const lang = currentLang.value;
  const i18n = skillObj.descriptionI18n || {};
  const localized = i18n[lang] || i18n['en'] || skillObj.description || '';
  return localized.replace(/\[Skill:.*?\]\s*/, '');
}

function getNonOauthFields(entry, phase) {
  return getFields(entry).filter(f =>
    f.type !== 'oauth' && f.widget !== 'oauth' && isFieldVisibleInPhase(f, phase) && isFieldVisibleHere(entry, f));
}

/**
 * Whether this field means anything in the state this instance is in.
 *
 * `visibleWhen` names sibling fields and the values they must hold, and the schema is where that
 * condition is written, not this file: `firstInteraction` asks whether a fragment also goes into
 * the welcome message, which cannot happen for a fragment that `inject` keeps out of the prompt
 * altogether, so the contract declares `{"inject": true}` and the runtime applies the same rule.
 *
 * Compared as strings, because that is how a business variable stores a boolean, and against the
 * sibling's default when nothing has been written: `inject` is on unless it was turned off.
 */
function isFieldVisibleHere(entry, field) {
  if (!field.visibleWhen) return true;
  return Object.keys(field.visibleWhen).every(siblingKey => {
    const sibling = getFields(entry).find(f => f.key === siblingKey);
    const raw = getFieldValue(entry, siblingKey);
    const value = raw === '' || raw === undefined
      ? (sibling && sibling.default !== undefined ? sibling.default : '')
      : raw;
    return String(value) === String(field.visibleWhen[siblingKey]);
  });
}

/**
 * Whether this entry, in this phase, shows a box a %%var%% template can be written in.
 *
 * The syntax of those templates is one paragraph, and it used to live inside the hint of every
 * prompt field: 36 copies of the same 550 characters across six skills and three language slots,
 * so a screen with two prompt boxes said it twice. It is now said once, here, and the hints say
 * only what is true of their own field.
 */
function hasTemplateFields(entry, phase) {
  return getNonOauthFields(entry, phase).some(f => f.type === 'textarea' || String(f.key).startsWith('prompt'));
}

function isFieldVisibleInPhase(field, phase) {
  if (!field.phases || field.phases.length === 0) return true;
  return field.phases.includes(phase);
}

// --- Key/Value pair helpers ---
// Separate reactive state to allow empty-key rows during editing
const kvState = ref({});

function kvStateKey(phase, entryIdx, fieldKey) {
  return `${phase}_${entryIdx}_${fieldKey}`;
}

function parseKeyValue(jsonStr) {
  try {
    const obj = typeof jsonStr === 'string' ? JSON.parse(jsonStr || '{}') : (jsonStr || {});
    return Object.entries(obj).map(([key, value]) => ({ key, value: String(value) }));
  } catch {
    return [];
  }
}

function serializeKeyValue(pairs) {
  const obj = {};
  for (const pair of pairs) {
    if (pair.key && pair.key.trim()) {
      obj[pair.key.trim()] = pair.value || '';
    }
  }
  return JSON.stringify(obj);
}

function getKeyValuePairs(phase, entryIdx, fieldKey) {
  const sk = kvStateKey(phase, entryIdx, fieldKey);
  if (!kvState.value[sk]) {
    const entry = getPhaseEntries(phase)[entryIdx];
    kvState.value[sk] = parseKeyValue(getFieldValue(entry, fieldKey));
  }
  return kvState.value[sk];
}

function syncKvToParam(phase, entryIdx, fieldKey) {
  const sk = kvStateKey(phase, entryIdx, fieldKey);
  const pairs = kvState.value[sk] || [];
  setFieldValue(phase, entryIdx, fieldKey, serializeKeyValue(pairs));
}

function updateKeyValuePair(phase, entryIdx, fieldKey, pairIdx, prop, value) {
  const pairs = getKeyValuePairs(phase, entryIdx, fieldKey);
  if (pairs[pairIdx]) {
    pairs[pairIdx][prop] = value;
  }
  syncKvToParam(phase, entryIdx, fieldKey);
}

function addKeyValuePair(phase, entryIdx, fieldKey) {
  const pairs = getKeyValuePairs(phase, entryIdx, fieldKey);
  pairs.push({ key: '', value: '' });
}

function removeKeyValuePair(phase, entryIdx, fieldKey, pairIdx) {
  const pairs = getKeyValuePairs(phase, entryIdx, fieldKey);
  pairs.splice(pairIdx, 1);
  syncKvToParam(phase, entryIdx, fieldKey);
}

// --- Tuple helpers (reuses TupleVariable widget from BusinessConfiguration) ---
const tupleState = ref({});

function tupleStateKey(phase, entryIdx, fieldKey) {
  return `${phase}_${entryIdx}_${fieldKey}`;
}

function parseTupleValue(value) {
  if (Array.isArray(value)) return value;
  try {
    const parsed = typeof value === 'string' ? JSON.parse(value || '[]') : (value || []);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function getTupleValue(phase, entryIdx, fieldKey) {
  const sk = tupleStateKey(phase, entryIdx, fieldKey);
  if (!tupleState.value[sk]) {
    const entry = getPhaseEntries(phase)[entryIdx];
    tupleState.value[sk] = parseTupleValue(getFieldValue(entry, fieldKey));
  }
  return tupleState.value[sk];
}

function setTupleValue(phase, entryIdx, fieldKey, value) {
  const sk = tupleStateKey(phase, entryIdx, fieldKey);
  tupleState.value[sk] = value;
  // Store as native array — serializeConfig handles JSON.stringify on the whole config
  setFieldValue(phase, entryIdx, fieldKey, value);
}

function getTupleSelection(field) {
  if (field.valuesSelection) {
    return field.valuesSelection[currentLang.value] || field.valuesSelection['en'] || [];
  }
  return [];
}

function getOauthFields(entry, phase) {
  return getFields(entry).filter(field => (field.type === 'oauth' || field.widget === 'oauth') &&
    isFieldVisibleInPhase(field, phase) && isFieldVisibleHere(entry, field));
}

const oauthStatus = ref({});
const savedConfig = ref(null);
const oauthBusy = ref(false);

function oauthKey(field, entry, phase) {
  return JSON.stringify([phase, entry.instanceId, field.key]);
}

function supportedOAuth(field) {
  if (field.provider !== 'google_calendar' || field.key !== 'SKILL_CALENDAR_AUTH') return false;
  try {
    return assertScopesAllowed(field.scopes || [], 'skill-calendar').split(' ').includes('https://www.googleapis.com/auth/calendar');
  } catch { return false; }
}

function savedEntry(entry, phase) {
  return savedConfig.value?.[phase]?.find(item => item.instanceId === entry.instanceId && item.skill === entry.skill);
}

function oauthGrant(field, entry, phase) {
  const saved = savedEntry(entry, phase);
  if (!saved) return null;
  const value = saved.params?.[field.key];
  return value === undefined ? '' : typeof value === 'string' ? value : null;
}

function oauthAvailability(field, entry, phase) {
  if (!supportedOAuth(field)) return 'unsupported';
  return oauthStatus.value[oauthKey(field, entry, phase)] || 'unknown';
}

async function checkOAuthStatus() {
  const user = store.state.user;
  if (!user || oauthBusy.value) return;
  oauthBusy.value = true;
  oauthStatus.value = {};
  try {
    savedConfig.value = await agentSkillsUtils.getSavedConfiguration(user, props.businessId);
    for (const phase of PHASES) {
      for (const entry of config.value[phase] || []) {
        for (const field of getOauthFields(entry, phase)) {
          if (!supportedOAuth(field) || !savedEntry(entry, phase) || typeof oauthGrant(field, entry, phase) !== 'string') continue;
          try {
            oauthStatus.value[oauthKey(field, entry, phase)] = await agentSkillsUtils.getCalendarAvailability(
              user, props.businessId, oauthGrant(field, entry, phase));
          } catch {
            oauthStatus.value[oauthKey(field, entry, phase)] = 'unknown';
          }
        }
      }
    }
  } catch {
    savedConfig.value = null;
  } finally {
    oauthBusy.value = false;
  }
}

async function handleOAuthConnect(field, entry, phase) {
  if (props.disabled || oauthBusy.value || !supportedOAuth(field)) return;
  oauthBusy.value = true;
  try {
    const user = store.state.user;
    if (!user || !entry.instanceId) throw new Error('saved_instance_required');
    const scopes = assertScopesAllowed(field.scopes || [], 'skill-calendar');
    savedConfig.value = await agentSkillsUtils.getSavedConfiguration(user, props.businessId);
    const saved = savedEntry(entry, phase);
    if (!saved || (getFieldValue(entry, field.key) || '') !== (saved.params?.[field.key] || '')) {
      throw new Error('saved_grant_required');
    }
    const grantName = oauthGrant(field, entry, phase);
    if (typeof grantName !== 'string') throw new Error('invalid_saved_grant');
    const returnQuery = new URLSearchParams({ id: props.businessId, skillPhase: phase, skillInstance: entry.instanceId });
    const { state, codeChallenge } = await GoogleAuthFlow.begin({
      provider: field.provider, businessId: props.businessId, grantName, phase,
      instanceId: entry.instanceId, ownerUid: user.uid,
      returnUrl: '/businessconfiguration?' + returnQuery, scopes: scopes.split(' ')
    });
    const authUrl = new URL('https://accounts.google.com/o/oauth2/v2/auth');
    authUrl.searchParams.set('client_id', process.env.VUE_APP_GOOGLE_CLIENT_ID);
    authUrl.searchParams.set('redirect_uri', process.env.VUE_APP_GOOGLE_REDIRECT_URI);
    authUrl.searchParams.set('response_type', 'code');
    authUrl.searchParams.set('scope', scopes);
    authUrl.searchParams.set('access_type', 'offline');
    authUrl.searchParams.set('prompt', 'consent');
    authUrl.searchParams.set('state', state);
    authUrl.searchParams.set('code_challenge', codeChallenge);
    authUrl.searchParams.set('code_challenge_method', 'S256');
    window.location.href = authUrl.toString();
  } catch {
    toast.add({ severity: 'error', summary: t('widgets.agentSkills.handoff.unavailable'),
      detail: t('widgets.agentSkills.handoff.saveFirst'), life: 8000 });
  } finally {
    oauthBusy.value = false;
  }
}

async function focusSavedTarget() {
  const target = props.focusTarget;
  if (!target || !PHASES.includes(target.phase)) return;
  expandedPhases.value[target.phase] = true;
  await nextTick();
  const cards = document.querySelectorAll('.agent-skills-configurator [data-skill-instance]');
  [...cards].find(card => card.dataset.skillInstance === target.instanceId && card.dataset.skillPhase === target.phase)
    ?.scrollIntoView({ block: 'center' });
}

watch(() => props.focusTarget, focusSavedTarget, { deep: true });
</script>

<template>
  <div class="agent-skills-configurator">
    <Toast />
    <div v-if="loading" class="flex align-items-center justify-content-center p-4">
      <ProgressSpinner style="width: 30px; height: 30px" strokeWidth="4" />
      <span class="ml-2">{{ t('widgets.agentSkills.loading') }}</span>
    </div>

    <div v-else-if="availableSkills.length === 0" class="empty-state p-4 text-center">
      <i class="pi pi-box" style="font-size: 2rem; color: var(--p-text-muted-color)"></i>
      <p class="mt-2 mb-0 text-color-secondary">{{ t('widgets.agentSkills.noSkills') }}</p>
    </div>

    <div v-else class="phases-container">
      <!-- One section per phase -->
      <div v-for="phase in PHASES" :key="phase" class="phase-section"
           :class="{ 'phase-has-entries': phaseEntryCount(phase) > 0 }">

        <!-- Phase header -->
        <div class="phase-header" @click="togglePhase(phase)"
             :style="{ borderLeftColor: phaseInfo[phase].color }">
          <div class="phase-header-left">
            <i :class="expandedPhases[phase] ? 'pi pi-chevron-down' : 'pi pi-chevron-right'"
               class="expand-icon"></i>
            <i :class="phaseInfo[phase].icon" class="phase-icon"
               :style="{ color: phaseInfo[phase].color }"></i>
            <div class="phase-title-block">
              <span class="phase-title">{{ phaseInfo[phase].label }}</span>
              <span class="phase-subtitle">{{ phaseInfo[phase].hint }}</span>
            </div>
          </div>
          <Tag v-if="phaseEntryCount(phase) > 0"
               :value="phaseEntryCount(phase) + ' ' + t('widgets.agentSkills.skills')"
               severity="info" class="phase-badge" />
        </div>

        <!-- Phase content (expanded) -->
        <div v-if="expandedPhases[phase]" class="phase-body">

          <!-- Configured skill instances -->
          <div v-if="getPhaseEntries(phase).length > 0" class="entries-list">
            <div v-for="(entry, idx) in getPhaseEntries(phase)" :key="idx"
                 :class="['entry-card', { 'entry-orphaned': isOrphanedEntry(entry), 'entry-focused': focusTarget?.phase === phase && focusTarget?.instanceId === entry.instanceId }]"
                 :data-skill-instance="entry.instanceId" :data-skill-phase="phase">
              <!-- Entry header -->
              <div class="entry-header">
                <div class="entry-info">
                  <span class="entry-name">{{ instanceLabel(entry, phase) }}</span>
                  <span v-if="isOrphanedEntry(entry)" class="entry-orphaned-hint">
                    {{ t('widgets.agentSkills.skillUnavailable') }}
                  </span>
                  <span v-else-if="skillDescription(entry)" class="entry-description">{{ skillDescription(entry) }}</span>
                </div>
                <Button icon="pi pi-times" severity="danger" text rounded size="small"
                        :disabled="disabled" @click="removeEntry(phase, idx)"
                        :title="t('widgets.agentSkills.removeSkill')" />
              </div>

              <div v-if="getOauthFields(entry, phase).length > 0" class="entry-oauth">
                <div v-for="field in getOauthFields(entry, phase)" :key="field.key" class="oauth-field">
                  <span class="oauth-label">{{ getFieldLabel(field) }}</span>
                  <p class="oauth-availability">{{ t(`widgets.agentSkills.handoff.${oauthAvailability(field, entry, phase)}`) }}</p>
                  <small v-if="oauthGrant(field, entry, phase) !== null">{{ oauthGrant(field, entry, phase) === '' ? t('widgets.agentSkills.handoff.shared') : t('widgets.agentSkills.handoff.named', { grant: oauthGrant(field, entry, phase) }) }}</small>
                  <div class="oauth-actions">
                    <Button :label="t('widgets.agentSkills.oauthConnect')" icon="pi pi-external-link"
                            outlined size="small" class="skill-oauth-connect"
                            @click="handleOAuthConnect(field, entry, phase)"
                            :disabled="disabled || oauthBusy || !supportedOAuth(field) || oauthGrant(field, entry, phase) === null" />
                    <Button :label="t('widgets.agentSkills.handoff.refresh')" icon="pi pi-refresh"
                            text size="small" :disabled="oauthBusy || !supportedOAuth(field)"
                            @click="checkOAuthStatus" />
                  </div>
                  <small v-if="getFieldHint(field)" class="config-hint">{{ getFieldHint(field) }}</small>
                </div>
              </div>

              <!-- Config fields (non-OAuth) -->
              <div v-if="getNonOauthFields(entry, phase).length > 0" class="entry-fields">
                <div v-for="field in getNonOauthFields(entry, phase)" :key="field.key" class="config-field">
                  <label class="config-label">
                    {{ getFieldLabel(field) }}
                    <span v-if="field.required" class="required-mark">*</span>
                  </label>

                  <!-- Boolean toggle -->
                  <ToggleSwitch v-if="field.type === 'boolean'"
                                :modelValue="getFieldValue(entry, field.key) === 'true' || getFieldValue(entry, field.key) === true"
                                @update:modelValue="setFieldValue(phase, idx, field.key, $event ? 'true' : 'false')"
                                :disabled="disabled" />

                  <!-- Number input -->
                  <InputNumber v-else-if="field.type === 'number'"
                               :modelValue="Number(getFieldValue(entry, field.key)) || field.default || 0"
                               @update:modelValue="setFieldValue(phase, idx, field.key, String($event))"
                               :disabled="disabled"
                               :min="field.min"
                               :max="field.max"
                               class="w-full"
                               size="small" />

                  <!-- Enum dropdown -->
                  <Dropdown v-else-if="field.type === 'enum'"
                            :modelValue="getFieldValue(entry, field.key) || field.default || ''"
                            @update:modelValue="setFieldValue(phase, idx, field.key, $event)"
                            :options="field.options || []"
                            optionLabel="label"
                            optionValue="value"
                            :disabled="disabled"
                            :placeholder="getFieldPlaceholder(field)"
                            class="w-full"
                            size="small" />

                  <!-- Key/Value pairs -->
                  <div v-else-if="field.type === 'keyvalue'" class="kv-editor">
                    <div v-for="(pair, pairIdx) in getKeyValuePairs(phase, idx, field.key)" :key="pairIdx"
                         class="kv-row">
                      <InputText :modelValue="pair.key"
                                 @update:modelValue="updateKeyValuePair(phase, idx, field.key, pairIdx, 'key', $event)"
                                 :disabled="disabled"
                                 placeholder="Key"
                                 class="kv-key"
                                 size="small" />
                      <InputText :modelValue="pair.value"
                                 @update:modelValue="updateKeyValuePair(phase, idx, field.key, pairIdx, 'value', $event)"
                                 :disabled="disabled"
                                 placeholder="Value"
                                 class="kv-value"
                                 size="small" />
                      <Button icon="pi pi-trash" severity="danger" text rounded size="small"
                              :disabled="disabled"
                              @click="removeKeyValuePair(phase, idx, field.key, pairIdx)" />
                    </div>
                    <Button icon="pi pi-plus" :label="t('widgets.agentSkills.addPair')"
                            severity="secondary" text size="small"
                            :disabled="disabled"
                            @click="addKeyValuePair(phase, idx, field.key)" />
                  </div>

                  <!-- Tuples (variable extraction) — same widget as REST API variables -->
                  <TupleVariable v-else-if="field.type === 'tuples'"
                                 :recipient="getTupleValue(phase, idx, field.key)"
                                 @update:recipient="setTupleValue(phase, idx, field.key, $event)"
                                 :vselection="getTupleSelection(field)" />

                  <!-- Textarea (multiline text) -->
                  <Textarea v-else-if="field.type === 'textarea'"
                            :modelValue="getFieldValue(entry, field.key)"
                            @update:modelValue="setFieldValue(phase, idx, field.key, $event)"
                            :disabled="disabled"
                            :placeholder="getFieldPlaceholder(field)"
                            class="w-full"
                            rows="4"
                            autoResize />

                  <!-- JSON editor -->
                  <JsonEditorVue v-else-if="field.type === 'json'"
                                 :modelValue="getFieldValue(entry, field.key)"
                                 @update:modelValue="setFieldValue(phase, idx, field.key, $event)"
                                 mode="text"
                                 class="w-full json-editor-field" />

                  <!-- Password -->
                  <InputText v-else-if="field.type === 'password'"
                             :modelValue="getFieldValue(entry, field.key)"
                             @update:modelValue="setFieldValue(phase, idx, field.key, $event)"
                             :disabled="disabled"
                             type="password"
                             :placeholder="getFieldPlaceholder(field)"
                             class="w-full"
                             size="small" />

                  <!-- Default: string, url -->
                  <InputText v-else
                             :modelValue="getFieldValue(entry, field.key)"
                             @update:modelValue="setFieldValue(phase, idx, field.key, $event)"
                             :disabled="disabled"
                             :type="field.type === 'url' ? 'url' : 'text'"
                             :placeholder="getFieldPlaceholder(field)"
                             class="w-full"
                             size="small" />

                  <small v-if="getFieldHint(field)" class="config-hint">{{ getFieldHint(field) }}</small>
                </div>

                <!-- Said once for the whole entry, not once per prompt field. -->
                <details v-if="hasTemplateFields(entry, phase)" class="template-help">
                  <summary>{{ t('widgets.agentSkills.templateSyntaxTitle') }}</summary>
                  <p>{{ t('widgets.agentSkills.templateSyntaxHelp') }}</p>
                </details>
              </div>
            </div>
          </div>

          <!-- Empty state for phase -->
          <div v-else class="phase-empty">
            <span>{{ t('widgets.agentSkills.noSkillsInPhase') }}</span>
          </div>

          <!-- Add skill dropdown -->
          <div v-if="addableSkillOptions(phase).length > 0 && !disabled" class="add-skill-row">
            <Dropdown v-model="addSkillSelection[phase]"
                      :options="addableSkillOptions(phase)"
                      optionLabel="label"
                      optionValue="value"
                      :placeholder="t('widgets.agentSkills.addSkill')"
                      class="add-skill-dropdown"
                      size="small"
                      @update:modelValue="onAddSkill(phase)" />
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped lang="less">
@import '../../assets/style/colors';

.agent-skills-configurator {
  border: 1px solid @mrcall_borders;
  border-radius: 8px;
  overflow: hidden;
  background: white;
}

.empty-state {
  padding: 2rem;
}

.phases-container {
  display: flex;
  flex-direction: column;
}

.phase-section {
  border-bottom: 1px solid @mrcall_borders;
  &:last-child {
    border-bottom: none;
  }
}

.phase-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 16px;
  cursor: pointer;
  border-left: 3px solid transparent;
  transition: background-color 0.15s;
  &:hover {
    background-color: @mrcall_light_grey_2;
  }
}

.phase-has-entries > .phase-header {
  background-color: rgba(59, 130, 246, 0.03);
}

.phase-header-left {
  display: flex;
  align-items: center;
  gap: 10px;
}

.expand-icon {
  font-size: 0.7rem;
  color: var(--p-text-muted-color);
  width: 14px;
  text-align: center;
}

.phase-icon {
  font-size: 1rem;
}

.phase-title-block {
  display: flex;
  flex-direction: column;
  gap: 1px;
}

.phase-title {
  font-weight: 600;
  font-size: 0.9rem;
}

.phase-subtitle {
  font-size: 0.75rem;
  color: var(--p-text-muted-color);
}

.phase-badge {
  font-size: 0.65rem !important;
  padding: 1px 6px !important;
}

.phase-body {
  border-top: 1px solid @mrcall_borders;
  background-color: @mrcall_light_grey_2;
  padding: 12px 16px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.phase-empty {
  font-size: 0.8rem;
  color: var(--p-text-muted-color);
  font-style: italic;
  padding: 4px 0;
}

.entries-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.entry-card {
  background: white;
  border: 1px solid @mrcall_borders;
  border-radius: 6px;
  overflow: hidden;
}

.entry-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  padding: 10px 12px;
  gap: 8px;
}

.entry-info {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
  flex: 1;
}

.entry-name {
  font-weight: 600;
  font-size: 0.85rem;
}

.entry-description {
  font-size: 0.75rem;
  color: var(--p-text-muted-color);
  line-height: 1.3;
}


.entry-fields {
  border-top: 1px solid @mrcall_borders;
  padding: 10px 12px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.config-field {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.config-label {
  font-size: 0.8rem;
  font-weight: 500;
}

.required-mark {
  color: #ef4444;
}

.template-help {
  margin-top: 0.5rem;
  font-size: 0.75rem;
  color: var(--p-text-muted-color, #6b7280);
}

.template-help summary {
  cursor: pointer;
}

.template-help p {
  margin: 0.35rem 0 0;
  line-height: 1.45;
}

.config-hint {
  font-size: 0.72rem;
  color: var(--p-text-muted-color);
}

.entry-oauth {
  border-top: 1px solid @mrcall_borders;
  padding: 10px 12px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.oauth-field {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.oauth-status {
  display: flex;
  align-items: center;
  gap: 8px;
}

.oauth-label {
  font-size: 0.8rem;
  font-weight: 500;
  flex: 1;
}

.oauth-badge {
  font-size: 0.6rem !important;
  padding: 1px 6px !important;
}

.oauth-actions {
  display: flex;
  gap: 6px;
}

.kv-editor {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.kv-row {
  display: flex;
  align-items: center;
  gap: 6px;
}

.kv-key {
  flex: 2;
}

.kv-value {
  flex: 3;
}

.add-skill-row {
  padding-top: 2px;
}

.add-skill-dropdown {
  width: 100%;
}

.json-editor-field {
  min-height: 120px;
}

.entry-focused { outline: 2px solid var(--primary-color); }
.oauth-availability { margin: 0; font-size: 0.85rem; overflow-wrap: anywhere; }

.entry-orphaned {
  border-color: #f59e0b;
  background: #fffbeb;
}

.entry-orphaned-hint {
  font-size: 0.72rem;
  color: #d97706;
  font-style: italic;
}
</style>
