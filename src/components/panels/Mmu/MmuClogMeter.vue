<template>
    <svg ref="clogMeter" viewBox="0 0 140 140" preserveAspectRatio="xMidYMid meet" :class="svgClasses">
        <title v-if="analogTitle">{{ analogTitle }}</title>
        <g transform="rotate(120 70 70)">
            <circle
                cx="70"
                cy="70"
                r="50"
                class="v-progress-circular__underlay"
                fill="transparent"
                stroke-width="18"
                :stroke-dasharray="CIRCUMFERENCE"
                :stroke-dashoffset="DIAL_ARC" />
            <circle
                ref="dialCircle"
                cx="70"
                cy="70"
                r="50"
                class="primary-color"
                fill="transparent"
                stroke-width="18"
                :stroke-dasharray="CIRCUMFERENCE"
                :stroke-dashoffset="dashOffset" />
        </g>
        <g :transform="headroomTransform">
            <circle
                cx="70"
                cy="70"
                r="50"
                class="warning-color"
                fill="transparent"
                stroke-width="18"
                opacity="0.3"
                :stroke-dasharray="CIRCUMFERENCE"
                :stroke-dashoffset="headroomArc" />
        </g>

        <line
            ref="minHeadroomLine"
            :x1="x1MinHeadroom"
            :y1="y1MinHeadroom"
            x2="70"
            y2="70"
            :class="minHeadroomLineClasses"
            stroke-width="4"
            stroke-dashoffset="0"
            stroke-dasharray="23,63" />
        <line
            :x1="X1_START"
            :y1="Y1_START"
            x2="70"
            y2="70"
            stroke="white"
            stroke-width="2"
            stroke-dashoffset="0"
            stroke-dasharray="22,63" />
        <line
            :x1="X1_END"
            :y1="Y1_END"
            x2="70"
            y2="70"
            class="warning-color"
            stroke-width="2"
            stroke-dashoffset="0"
            stroke-dasharray="22,63" />

        <text x="70" y="64" text-anchor="middle" class="small-text-color text-uppercase" font-size="12px">
            {{ headingText }}
        </text>
        <text
            x="70"
            y="79"
            text-anchor="middle"
            class="small-text-color text-uppercase"
            font-size="14px"
            font-weight="bold">
            {{ stateText }}
        </text>
        <text
            v-if="encoderDetectionMode !== ENCODER_DETECTION_OFF"
            x="70"
            y="122"
            text-anchor="middle"
            class="small-text-color"
            font-size="12px">
            {{ detectionModeText }}
        </text>
        <text x="32" y="139" text-anchor="end" class="small-text-color" font-size="12px">
            {{ encoderDetectionLength }}
        </text>
        <text x="106" y="139" class="small-text-color" font-size="12px">0mm</text>
    </svg>
</template>

<script lang="ts">
import { Component, Mixins, Ref, Watch } from 'vue-property-decorator'
import BaseMixin from '@/components/mixins/base'
import MmuMixin, { ENCODER_DETECTION_AUTO, ENCODER_DETECTION_OFF } from '@/components/mixins/mmu'

@Component
export default class MmuClogMeter extends Mixins(BaseMixin, MmuMixin) {
    @Ref() readonly dialCircle!: SVGCircleElement

    ENCODER_DETECTION_OFF = ENCODER_DETECTION_OFF

    ROTATION_TIME = 1
    CIRCUMFERENCE = 2 * Math.PI * 50
    DIAL_ARC = this.CIRCUMFERENCE * (60 / 360)
    X1_START = 70 + 63 * Math.cos((120 * Math.PI) / 180)
    Y1_START = 70 + 63 * Math.sin((120 * Math.PI) / 180)
    X1_END = 70 + 63 * Math.cos((60 * Math.PI) / 180)
    Y1_END = 70 + 63 * Math.sin((60 * Math.PI) / 180)

    get encoderDesiredHeadroom() {
        return this.mmuEncoder?.desired_headroom ?? 0
    }

    get encoderDetectionLength() {
        return this.mmuEncoder?.detection_length ?? 0
    }

    get encoderDetectionMode() {
        return this.mmu?.flowguard?.encoder_mode ?? this.mmuEncoder?.detection_mode ?? ENCODER_DETECTION_OFF
    }

    get detectionModeText() {
        if (this.encoderDetectionMode === ENCODER_DETECTION_AUTO) return this.$t('Panels.MmuPanel.Auto')

        return this.$t('Panels.MmuPanel.FilamentStatus.EncoderModeStatic')
    }

    get headingText() {
        if (this.encoderEnabled) return this.$t('Panels.MmuPanel.Flowrate')

        return `${this.$t('Panels.MmuPanel.Flow')}${this.$t('Panels.MmuPanel.Guard')}`
    }

    get stateText() {
        if (this.encoderEnabled) return `${this.encoderFlowRate}%`

        return this.$t('Panels.MmuPanel.FilamentStatus.Off')
    }

    get analogTitle() {
        const analog = this.mmuEncoder?.analog?.value
        if (typeof analog !== 'number') return ''

        return this.$t('Panels.MmuPanel.FilamentStatus.EncoderAnalog', { value: analog.toFixed(2) }).toString()
    }

    get encoderEnabled() {
        return this.mmuEncoder?.enabled ?? false
    }

    get encoderFlowRate() {
        return this.mmuEncoder?.flow_rate ?? 0
    }

    get svgClasses() {
        return {
            'disabled-clog':
                this.encoderDetectionMode === ENCODER_DETECTION_OFF || (!this.encoderEnabled && !this.isMmuPaused),
        }
    }

    get headroom() {
        return this.mmuEncoder?.headroom ?? 0
    }

    get headroomMin() {
        return this.mmuEncoder?.min_headroom ?? 0
    }

    get headroomWarning() {
        return this.headroomMin < this.encoderDesiredHeadroom
    }

    get minHeadroomLineClasses() {
        return {
            'warning-color': this.headroomWarning,
            'primary-color': !this.headroomWarning,
        }
    }

    get headroomArc() {
        if (this.encoderDetectionLength === 0) return this.CIRCUMFERENCE

        return this.CIRCUMFERENCE * (1 - (this.encoderDesiredHeadroom / this.encoderDetectionLength) * (300 / 360))
    }

    get headroomRotate() {
        if (this.encoderDetectionLength === 0) return 120

        return 420 - (this.encoderDesiredHeadroom / this.encoderDetectionLength) * 300
    }

    get headroomTransform() {
        return `rotate(${this.headroomRotate} 70 70)`
    }

    get clogPercent() {
        if (this.encoderDetectionLength === 0) return 100

        return this.calcClogPercent(this.headroom, this.encoderDetectionLength)
    }

    get minHeadroomPercent() {
        if (this.encoderDetectionLength === 0) return 100

        return this.calcClogPercent(this.headroomMin, this.encoderDetectionLength)
    }

    get minHeadroomAngle() {
        return this.minHeadroomPercent * 3 // 300 degree range
    }

    get x1MinHeadroom() {
        return 70 + 64 * Math.cos(((120 + this.minHeadroomAngle) * Math.PI) / 180)
    }

    get y1MinHeadroom() {
        return 70 + 64 * Math.sin(((120 + this.minHeadroomAngle) * Math.PI) / 180)
    }

    get dashOffset() {
        return this.CIRCUMFERENCE * ((100 - (this.clogPercent * 300) / 360) / 100)
    }

    private calcClogPercent(value: number, encoderDetectionLength: number) {
        return (
            (Math.min(Math.max(0, encoderDetectionLength - value), encoderDetectionLength) / encoderDetectionLength) *
            100
        )
    }

    @Watch('dashOffset', { immediate: true })
    onDashOffsetChanged(newValue: number) {
        if (!this.dialCircle) return

        const currentOffset = parseFloat(this.dialCircle?.style?.strokeDashoffset) || this.CIRCUMFERENCE
        const difference = Math.abs(currentOffset - newValue)
        const duration = (difference / this.CIRCUMFERENCE) * this.ROTATION_TIME
        this.dialCircle.style.transition = `stroke-dashoffset ${duration}s ease-out`
    }
}
</script>

<style scoped>
.disabled-clog {
    opacity: 0.5;
}
.primary-color {
    stroke: var(--v-primary-lighten1, #2ca9bc);
}
.warning-color {
    stroke: var(--v-error-base, #ff0000);
}
.small-text-color {
    fill: var(--v-primary-lighten1, #2ca9bc);
}
</style>
