import { component, errors, run, vue } from './helpers.mjs'

const REF_A = '@Ref() readonly a!: HTMLElement'
const REF_B = '@Ref() readonly b!: HTMLElement'

const invalid = (code, messageIds, output) => ({
    code: component(code),
    errors: errors(...messageIds),
    output: output ? component(output) : null,
})

run('ref-declaration', {
    valid: [
        component(REF_A),
        component('@Ref() readonly a!: HTMLElement | undefined'),
        component("@Ref('other') readonly a!: HTMLElement"),
        component(`${REF_A}\n${REF_B}`),
        component(`${REF_A}\n\n// note\n${REF_B}`),
        component("@Ref() readonly 'a'!: HTMLElement"),
        component('a?: HTMLElement'),
        // other decorators
        component('@Prop() a?: string'),

        // the ref is in the template
        vue(component(REF_A), '<div><p v-if="b"><i ref="a" /></p></div>'),
        vue(component(REF_A), '<div ref="a" />'),
        vue(component("@Ref('other') readonly a!: HTMLElement"), '<div ref="other" />'),
        // unknown names
        vue(component(REF_A), '<div :ref="name" />'),
        vue(component('@Ref(NAME) readonly a!: HTMLElement'), '<div />'),
        vue(component('@Ref() readonly [NAME]!: HTMLElement'), '<div />'),
        // no template
        { filename: 'Foo.vue', code: `<script lang="ts">\n${component(REF_A)}\n</script>` },
    ],
    invalid: [
        // declaration
        ...[
            '@Ref() a!: HTMLElement',
            '@Ref() declare readonly a: HTMLElement',
            '@Ref() private readonly a!: HTMLElement',
            '@Ref()\nreadonly a!: HTMLElement',
        ].map((code) => invalid(code, ['declaration'], REF_A)),
        // a fix would combine `!` with an initial value, which is invalid TypeScript
        invalid('@Ref() a: HTMLElement | null = null', ['declaration']),
        invalid('@Ref() readonly a!: HTMLElement | null = null', ['declaration']),
        // a fix would remove undefined from the type
        invalid('@Ref() readonly a?: HTMLElement', ['optional']),

        // name
        invalid("@Ref('a') readonly a!: HTMLElement", ['redundantName'], REF_A),
        invalid("@Ref('a') a!: HTMLElement", ['redundantName', 'declaration'], REF_A),

        invalid("@Ref('a',) readonly a!: HTMLElement", ['redundantName'], REF_A),
        invalid("@Ref('a') readonly 'a'!: HTMLElement", ['redundantName'], "@Ref() readonly 'a'!: HTMLElement"),
        // a fix must not remove comments
        invalid("@Ref(/* note */ 'a') readonly a!: HTMLElement", ['redundantName']),

        // blank lines
        invalid(`${REF_A}\n\n${REF_B}`, ['blankLine'], `${REF_A}\n${REF_B}`),

        // the ref is not in the template
        { ...vue(component(REF_A), '<div ref="b" />'), errors: errors('missingRef') },
        { ...vue(component("@Ref() readonly 'a'!: HTMLElement"), '<div ref="b" />'), errors: errors('missingRef') },
        { ...vue(component(REF_A), '<div class="a" />'), errors: errors('missingRef') },
        {
            ...vue(component("@Ref('other') readonly a!: HTMLElement"), '<div ref="a" />'),
            errors: errors('missingRef'),
        },
    ],
})
