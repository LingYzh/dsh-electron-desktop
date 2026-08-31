import { contextBridge, ipcRenderer } from 'electron'

export interface DshDesktopBridge {
  platform: string
  isDesktop: true
  openExternal: (url: string) => Promise<void>
  openConfigDirectory: () => Promise<void>
  revealAgentPreset: (agentPreset: string) => Promise<void>
  showNotification: (title: string, body: string) => void
}

const bridge: DshDesktopBridge = {
  platform: process.platform,
  isDesktop: true,
  openExternal: (url: string) => ipcRenderer.invoke('dsh:openExternal', url),
  openConfigDirectory: () => ipcRenderer.invoke('dsh:openConfigDirectory'),
  revealAgentPreset: (agentPreset: string) => ipcRenderer.invoke('dsh:revealAgentPreset', agentPreset),
  showNotification: (title: string, body: string) => {
    ipcRenderer.send('dsh:notify', { title, body })
  },
}

contextBridge.exposeInMainWorld('dshDesktop', bridge)
