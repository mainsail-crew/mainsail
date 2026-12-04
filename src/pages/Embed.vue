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
        <v-alert v-else-if="customNaviLinksLoaded" type="warning" text class="ma-6">
            {{ $t('Embed.NotFound', { path: $route.path }) }}
        </v-alert>
    </div>
</template>

<script lang="ts">
import { Component, Mixins } from 'vue-property-decorator'
import BaseMixin from '@/components/mixins/base'
import NavigationMixin, { NAVI_TARGET_EMBED, NaviPoint, naviEmbedPath } from '@/components/mixins/navigation'
import { topbarHeight } from '@/store/variables'

@Component
export default class PageEmbed extends Mixins(BaseMixin, NavigationMixin) {
    get entry(): NaviPoint | undefined {
        return this.customNaviLinks.find(
            (link) => link.target === NAVI_TARGET_EMBED && naviEmbedPath(link.title) === this.$route.path
        )
    }

    get src(): string | null {
        return this.entry?.href ?? null
    }

    get title(): string {
        return this.entry?.title ?? ''
    }

    get frameStyle(): Record<string, string> {
        return { height: `calc(var(--app-height) - ${topbarHeight}px)` }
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
