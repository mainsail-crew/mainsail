import { component, errors, run } from './helpers.mjs'

run('prop-options', {
    valid: [
        component('@Prop({ type: String, required: true }) readonly a!: string'),
        component('@Prop({ type: Number, default: 0 }) readonly a!: number'),
        component('@Prop({ type: String, required: false, default: null }) readonly a!: string | null'),
        component('@Prop({ type: Boolean }) readonly a!: boolean'),
        component('a = 1'),
    ],
    invalid: [
        { code: component('@Prop() readonly a!: string'), errors: errors('options') },
        { code: component('@Prop(String) readonly a!: string'), errors: errors('options') },
        { code: component('@Prop({ required: true }) readonly a!: string'), errors: errors('options') },
        { code: component('@Prop({ type: String }) readonly a!: string'), errors: errors('options') },
        { code: component('@Prop({ type: String, required: false }) readonly a!: string'), errors: errors('options') },
    ],
})
