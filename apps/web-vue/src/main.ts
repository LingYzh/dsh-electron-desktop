/**
 * Vue application entry: thin bootstrap over the Vue shell library.
 */
import { AppVueEntry } from '@deepseek-ai/dsh-client-web-vue'
import { mountVueApp } from './mount.ts'

const el = document.getElementById('app')
if (el === null) throw new Error('web vue app: missing #app')
void new AppVueEntry(el, { mountApp: mountVueApp }).run()
