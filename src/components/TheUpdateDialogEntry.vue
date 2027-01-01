<template>
    <div class="d-flex">
        <span class="terminal__prompt primary--text mr-2" aria-hidden="true"></span>
        <span class="terminal__message flex-grow-1">{{ entry.message }}</span>
        <span class="terminal__time d-none d-sm-inline ml-4">{{ time }}</span>
    </div>
</template>

<script lang="ts">
import Component from 'vue-class-component'
import { Mixins, Prop } from 'vue-property-decorator'
import BaseMixin from '@/components/mixins/base'
import { ServerUpdateManagerStateMessage } from '@/store/server/updateManager/types'

@Component
export default class TheUpdateDialogEntry extends Mixins(BaseMixin) {
    @Prop({ type: Object, required: true }) readonly entry!: ServerUpdateManagerStateMessage

    get time(): string {
        return this.formatTime(this.entry.date, true)
    }
}
</script>

<style scoped>
.terminal__prompt,
.terminal__time {
    flex-shrink: 0;
    user-select: none;
}

.terminal__prompt::before {
    content: '❯';
}

.terminal__message {
    min-width: 0;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
}

.terminal__time {
    color: #8a8a8a;
}
</style>
