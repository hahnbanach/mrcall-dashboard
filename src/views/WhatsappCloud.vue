<template>
  <div class="main-page-content-section">
    <WhatsappCloudApi/>
  </div>
  <footer id="pre-footer">
    <PreFooterRequireAssistance/>
  </footer>
</template>

<script>
import WhatsappCloudApi from "@/components/WhatsappCloudApi";
import PreFooterRequireAssistance from "@/components/PreFooterRequireAssistance";

/** The WhatsApp page of one business, `/whatsapp-cloud?id=<businessId>`; the page itself is the component. */
export default {
  components: {WhatsappCloudApi, PreFooterRequireAssistance},
  mounted() {
    window.scrollTo(0, 0);
  }
}
</script>

<style lang="less" scoped>
@import '../assets/style/colors';
@import '../assets/style/fonts';

#pre-footer {
  margin-top: auto;
  position: sticky;
  bottom: 0;
  left: 0;
  right: 0;
  z-index: 100;
}
</style>
