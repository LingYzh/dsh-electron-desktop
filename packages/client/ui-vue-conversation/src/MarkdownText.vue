<template>
    <div class="markdown-text" v-html="html" />
</template>

<script setup lang="ts">
import { computed } from 'vue'
import DOMPurify from 'dompurify'
import katex from 'katex'
import { marked } from 'marked'

const props = defineProps<{
    text: string
}>()

const html = computed(() => DOMPurify.sanitize(renderMath(props.text), {
    USE_PROFILES: { html: true },
}))

function renderMath(source: string): string {
    const replacements: string[] = []
    const store = (expression: string, displayMode: boolean): string => {
        const index = replacements.push(katex.renderToString(expression, {
            displayMode,
            throwOnError: false,
            strict: false,
        })) - 1
        return `DSHMATHPLACEHOLDER${index}END`
    }
    const prepared = source
        .replace(/\$\$([\s\S]+?)\$\$/g, (_match, expression: string) => store(expression.trim(), true))
        .replace(/(^|[^\\])\$([^\n$]+?)\$/g, (_match, prefix: string, expression: string) => `${prefix}${store(expression.trim(), false)}`)
    const rendered = marked.parse(prepared) as string
    return rendered.replace(/DSHMATHPLACEHOLDER(\d+)END/g, (_match, index: string) => replacements[Number(index)] ?? '')
}
</script>

<style scoped>
@import 'katex/dist/katex.min.css';

.markdown-text {
    color: inherit;
    font-size: 0.94rem;
    line-height: 1.7;
    overflow-wrap: anywhere;
}

.markdown-text :deep(p) {
    margin: 0 0 0.7rem;
}

.markdown-text :deep(p:last-child) {
    margin-bottom: 0;
}

.markdown-text :deep(pre) {
    margin: 0.75rem 0;
    padding: 0.85rem 1rem;
    border: 1px solid rgba(var(--v-theme-on-surface), 0.1);
    border-radius: 12px;
    background: rgba(var(--v-theme-on-surface), 0.055);
    overflow-x: auto;
}

.markdown-text :deep(code) {
    font-family: "JetBrains Mono", "SFMono-Regular", Consolas, monospace;
    font-size: 0.86em;
}

.markdown-text :deep(:not(pre) > code) {
    padding: 0.12rem 0.35rem;
    border-radius: 5px;
    background: rgba(var(--v-theme-on-surface), 0.075);
}

.markdown-text :deep(table) {
    width: 100%;
    margin: 0.75rem 0;
    border-collapse: collapse;
    overflow: hidden;
}

.markdown-text :deep(th),
.markdown-text :deep(td) {
    padding: 0.5rem 0.65rem;
    border: 1px solid rgba(var(--v-theme-on-surface), 0.13);
    text-align: start;
}

.markdown-text :deep(blockquote) {
    margin: 0.7rem 0;
    padding-inline-start: 0.9rem;
    border-inline-start: 3px solid rgb(var(--v-theme-primary));
    color: rgba(var(--v-theme-on-surface), 0.72);
}

.markdown-text :deep(a) {
    color: rgb(var(--v-theme-primary));
}
</style>
