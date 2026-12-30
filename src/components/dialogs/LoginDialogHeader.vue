<template>
    <div class="login-header d-flex align-center px-6" :style="headerStyle">
        <div class="login-header__text pr-4">
            <h1 class="text-h4 font-weight-light">{{ title }}</h1>
            <div class="text-body-2 text--secondary text-truncate mt-1" :title="hostText">{{ hostText }}</div>
        </div>
        <v-spacer />
        <img v-if="sidebarLogo" :src="sidebarLogo" class="login-logo" :alt="$t('App.Logo').toString()" />
        <mainsail-logo v-else :color="logoColor" class="login-logo login-logo--animated" aria-hidden="true" />
    </div>
</template>

<script lang="ts">
import { Component, Mixins, Prop } from 'vue-property-decorator'
import { TranslateResult } from 'vue-i18n'
import BaseMixin from '@/components/mixins/base'
import ThemeMixin from '@/components/mixins/theme'
import MainsailLogo from '@/components/ui/MainsailLogo.vue'

@Component({
    components: { MainsailLogo },
})
export default class LoginDialogHeader extends Mixins(BaseMixin, ThemeMixin) {
    @Prop({ type: String, required: true }) readonly title!: string | TranslateResult
    /** Name of the printer. Default: address of the current printer */
    @Prop({ type: String, default: null }) readonly host!: string | null

    get hostText(): string {
        return this.host ?? this.$store.getters['socket/getUrl'].replace(/^\/\//, '')
    }

    get logoColor(): string {
        return this.$store.state.gui.uiSettings.logo
    }

    get headerStyle(): Record<string, string> {
        return { backgroundImage: `url(${this.sidebarBgImage})` }
    }
}
</script>

<style scoped>
.login-header {
    height: 128px;
    background-position: center 30%;
    background-size: cover;
    /* the dark background has nearly the same color as the card, so the edge needs its own line */
    border-bottom: 3px solid var(--color-logo);
}

.login-header__text {
    min-width: 0;
}

.login-logo {
    flex: none;
    width: 96px;
    height: 84px;
    object-fit: contain;
}

.login-logo--animated ::v-deep path {
    animation: hoist-sail 600ms cubic-bezier(0.2, 0.8, 0.2, 1) backwards;
}

.login-logo--animated ::v-deep path:nth-child(2) {
    animation-delay: 100ms;
}

.login-logo--animated ::v-deep path:nth-child(3) {
    animation-delay: 200ms;
}

@keyframes hoist-sail {
    from {
        opacity: 0;
        transform: translate(-80px, 120px);
    }
}

@media (prefers-reduced-motion: reduce) {
    .login-logo--animated ::v-deep path {
        animation: none;
    }
}
</style>
