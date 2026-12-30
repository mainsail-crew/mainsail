<template>
    <svg class="qr-code" role="img" :viewBox="viewBox" shape-rendering="crispEdges">
        <rect width="100%" height="100%" fill="#fff" />
        <path :d="path" fill="#000" />
    </svg>
</template>

<script lang="ts">
import { Component, Prop, Vue } from 'vue-property-decorator'
import { encode } from 'uqr'

/** Empty modules around the code. The QR code standard requires 4, so that scanners find the code. */
const QUIET_ZONE = 4

@Component
export default class QrCode extends Vue {
    @Prop({ type: String, required: true }) readonly value!: string

    get code() {
        return encode(this.value, { ecc: 'M', border: QUIET_ZONE })
    }

    get viewBox(): string {
        return `0 0 ${this.code.size} ${this.code.size}`
    }

    get path(): string {
        return this.code.data
            .map((row, y) => row.map((isDark, x) => (isDark ? `M${x} ${y}h1v1h-1z` : '')).join(''))
            .join('')
    }
}
</script>

<style scoped>
.qr-code {
    display: block;
    width: 100%;
    max-width: 220px;
}
</style>
