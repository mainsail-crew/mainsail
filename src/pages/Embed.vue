<template>
    <div>
        <iframe
            v-if="src"
            :key="src"
            :src="src"
            :title="title"
            :style="frameStyle"
            class="embed-frame"
            allowfullscreen />
        <v-alert v-else-if="customNaviLinksStatus === 'error'" type="error" text class="ma-6">
            <div class="d-flex align-center">
                <span>{{ $t('Embed.LoadError') }}</span>
                <v-spacer />
                <v-btn small outlined color="error" class="ml-4" @click="retry">{{ $t('Embed.Retry') }}</v-btn>
            </div>
        </v-alert>
        <v-alert v-else-if="entry" type="warning" text class="ma-6">
            {{ $t('Embed.NoHref', { title }) }}
        </v-alert>
        <v-alert v-else-if="customNaviLinksStatus === 'loaded'" type="warning" text class="ma-6">
            {{ $t('Embed.NotFound', { path: $route.path }) }}
        </v-alert>
    </div>
</template>

<script lang="ts">
import { Component, Mixins } from 'vue-property-decorator'
import BaseMixin from '@/components/mixins/base'
import NavigationMixin, { NAVI_TARGET_EMBED, NaviPoint, naviEmbedPath } from '@/components/mixins/navigation'
import { topbarHeight } from '@/store/variables'

// the navi.json loader's value for a missing href; framing it would load Mainsail itself
const MISSING_HREF = '#'

@Component
export default class PageEmbed extends Mixins(BaseMixin, NavigationMixin) {
    get entry(): NaviPoint | undefined {
        return this.customNaviLinks.find(
            (link) => link.target === NAVI_TARGET_EMBED && naviEmbedPath(link.title) === this.$route.path
        )
    }

    get src(): string | null {
        const href = this.entry?.href?.trim()
        if (!href || href === MISSING_HREF) return null

        return href
    }

    get title(): string {
        return this.entry?.title ?? ''
    }

    get frameStyle(): Record<string, string> {
        return { height: `calc(var(--app-height) - ${topbarHeight}px)` }
    }

    retry(): void {
        this.sidebarNaviFileChanged(this.sidebarNaviFile)
    }
}
</script>

<style scoped>
.embed-frame {
    display: block;
    width: 100%;
    border: 0;
}
</style>
