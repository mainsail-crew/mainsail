import { RuleTester } from 'eslint'
import tseslint from '@typescript-eslint/parser'
import vueParser from 'vue-eslint-parser'
import { describe, it } from 'vitest'
import mainsail from '../../eslint-rules/index.mjs'

RuleTester.describe = describe
RuleTester.it = it
RuleTester.itOnly = it.only

const tester = new RuleTester({
    languageOptions: { parser: vueParser, parserOptions: { parser: tseslint, sourceType: 'module' } },
})

export const run = (name, tests) => tester.run(name, mainsail.rules[name], tests)

export const component = (body) => `@Component\nexport default class Foo extends Vue {\n${body}\n}`

export const vue = (script, template = '<div />', attributes = 'lang="ts"') => ({
    filename: 'Foo.vue',
    code: `<template>${template}</template>\n<script ${attributes}>\n${script}\n</script>`,
})

export const errors = (...messageIds) => messageIds.map((messageId) => ({ messageId }))
