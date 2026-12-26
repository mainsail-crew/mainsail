import { component, errors, run } from './helpers.mjs'

const PROP_A = '@Prop({ type: String, required: true }) readonly a!: string'
const PROP_B = '@Prop({ type: String, required: true }) readonly b!: string'

const invalid = (code, messageIds, output) => ({
    code: component(code),
    errors: errors(...messageIds),
    output: output ? component(output) : null,
})

run('prop-options', {
    valid: [
        component('@Prop({ type: String, required: true }) readonly a!: string'),
        component('@Prop({ type: Number, default: 0 }) readonly a!: number'),
        component('@Prop({ type: Boolean, default: false }) readonly a!: boolean'),
        component('@Prop({ type: String, default: null }) readonly a!: string | null'),
        component('@Prop({ type: String, default: undefined }) readonly a!: string | undefined'),
        component('@Prop({ type: Object, default: undefined }) readonly a!: unknown'),
        component('@Prop({ type: Object, default: null }) readonly a!: any'),
        component("@Prop({ type: Array, default() { return ['a'] } }) readonly a!: string[]"),
        // Prettier wraps the options of a long line
        component('@Prop({\n    type: String,\n    required: true,\n}) readonly a!: string'),
        // props are one block, a comment can start a new group
        component(`${PROP_A}\n${PROP_B}`),
        component(`${PROP_A}\n// note\n${PROP_B}`),
        component(`${PROP_A}\n\n// note\n${PROP_B}`),
        // blank lines around the props
        component(`a = 1\n\n${PROP_B}\n\nc = 1`),
        component("@Prop({ 'type': String, 'required': true }) readonly a!: string"),
        // the name can be a string or a variable
        component("@Prop({ type: String, required: true }) readonly 'a'!: string"),
        component('@Prop({ type: String, required: true }) readonly [NAME]!: string'),
        component('a = 1'),
        // other decorators
        component('@Ref() a?: HTMLElement'),
    ],
    invalid: [
        // type
        invalid('@Prop() readonly a!: string', ['type']),
        invalid('@Prop(String) readonly a!: string', ['type']),
        invalid('@Prop({ required: true }) readonly a!: string', ['type']),

        // required or default
        invalid('@Prop({ type: String }) readonly a!: string', ['missingDefault']),
        invalid('@Prop({ type: String, required: false }) readonly a!: string', ['missingDefault']),
        invalid(
            '@Prop({ type: Boolean }) readonly a!: boolean',
            ['missingDefault'],
            '@Prop({ type: Boolean, default: false }) readonly a!: boolean'
        ),
        invalid(
            '@Prop({ type: Boolean, required: false }) readonly a!: boolean',
            ['missingDefault'],
            '@Prop({ type: Boolean, default: false }) readonly a!: boolean'
        ),
        invalid(
            "@Prop({ type: String, required: false, default: '' }) readonly a!: string",
            ['requiredFalse'],
            "@Prop({ type: String, default: '' }) readonly a!: string"
        ),
        invalid("@Prop({ type: String, required: true, default: '' }) readonly a!: string", ['requiredWithDefault']),
        invalid('@Prop({ type: String, default: null }) readonly a!: string', ['emptyDefault']),
        invalid('@Prop({ type: String, default: undefined }) readonly a!: string', ['emptyDefault']),
        invalid('@Prop({ type: String, default: undefined }) readonly a!: string | null', ['emptyDefault']),
        // the fix removes `?`, but the wrong type is still reported
        invalid(
            '@Prop({ type: String, default: undefined }) readonly a?: string',
            ['emptyDefault', 'declaration'],
            '@Prop({ type: String, default: undefined }) readonly a!: string'
        ),
        // the value of a variable is unknown, so there is no fix
        invalid("@Prop({ type: String, required: REQUIRED, default: '' }) readonly a!: string", ['requiredLiteral']),
        invalid('@Prop({ type: Boolean, required: REQUIRED }) readonly a!: boolean', ['requiredLiteral']),
        // a spread or computed name can contain required or default, so there is no fix
        invalid("@Prop({ ...BASE, type: String, required: false, default: '' }) readonly a!: string", [
            'requiredFalse',
        ]),
        invalid("@Prop({ [NAME]: true, type: String, 'required': false, default: '' }) readonly a!: string", [
            'requiredFalse',
        ]),
        invalid('@Prop({ ...BASE, type: Boolean }) readonly a!: boolean', ['missingDefault']),

        // declaration
        ...[
            '@Prop({ type: String, required: true }) a!: string',
            '@Prop({ type: String, required: true }) readonly a: string',
            '@Prop({ type: String, required: true }) readonly a?: string',
            '@Prop({ type: String, required: true }) declare readonly a: string',
            '@Prop({ type: String, required: true }) private readonly a!: string',
            '@Prop({ type: String, required: true })\nreadonly a!: string',
        ].map((code) => invalid(code, ['declaration'], '@Prop({ type: String, required: true }) readonly a!: string')),
        invalid('@Prop({ type: String, required: true }) readonly a', ['declaration']),
        // a fix would combine `!` with an initial value, which is invalid TypeScript
        invalid("@Prop({ type: String, required: true }) a: string = 'x'", ['declaration']),
        invalid("@Prop({ type: String, required: true }) readonly a!: string = 'x'", ['declaration']),
        // a fix keeps the name as it is written
        invalid(
            "@Prop({ type: String, required: true }) 'a': string",
            ['declaration'],
            "@Prop({ type: String, required: true }) readonly 'a'!: string"
        ),
        invalid(
            '@Prop({ type: String, required: true }) [NAME]: string',
            ['declaration'],
            '@Prop({ type: String, required: true }) readonly [NAME]!: string'
        ),

        // blank lines
        invalid(`${PROP_A}\n\n    ${PROP_B}`, ['blankLine'], `${PROP_A}\n    ${PROP_B}`),
        invalid(`${PROP_A}\n\n\n${PROP_B}`, ['blankLine'], `${PROP_A}\n${PROP_B}`),

        // a fix must not remove comments
        invalid('@Prop({ type: String, required: true }) /* note */ a!: string', ['declaration']),
        invalid("@Prop({ type: String, /* note */ required: false, default: '' }) readonly a!: string", [
            'requiredFalse',
        ]),

        // all problems at once
        invalid(
            "@Prop({ type: String, required: false, default: '' })\ndeclare a: string",
            ['requiredFalse', 'declaration'],
            "@Prop({ type: String, default: '' }) readonly a!: string"
        ),
    ],
})
