import { staticLinked } from '../tsdown.client.ts'

export default staticLinked(
  '@deepseek-ai/dsh-client-web-vue',
  ['lib/types/index.js', 'lib/types/invariant.js'],
)
