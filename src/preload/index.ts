import { contextBridge, ipcRenderer } from 'electron'
import type { PmpApi } from '../shared/api'

const call = (channel: string) => (...args: unknown[]) => ipcRenderer.invoke(channel, ...args)

const api: PmpApi = {
  app: { info: call('app:info') as PmpApi['app']['info'] },
  bank: {
    summary: call('bank:summary') as PmpApi['bank']['summary'],
    getQuestions: call('bank:getQuestions') as PmpApi['bank']['getQuestions'],
    getCases: call('bank:getCases') as PmpApi['bank']['getCases']
  },
  exam: {
    create: call('exam:create') as PmpApi['exam']['create'],
    active: call('exam:active') as PmpApi['exam']['active'],
    save: call('exam:save') as PmpApi['exam']['save'],
    saveSync: (state) => {
      ipcRenderer.sendSync('exam:saveSync', state)
    },
    finish: call('exam:finish') as PmpApi['exam']['finish'],
    abandon: call('exam:abandon') as PmpApi['exam']['abandon'],
    get: call('exam:get') as PmpApi['exam']['get'],
    list: call('exam:list') as PmpApi['exam']['list'],
    history: call('exam:history') as PmpApi['exam']['history']
  },
  practice: {
    count: call('practice:count') as PmpApi['practice']['count'],
    next: call('practice:next') as PmpApi['practice']['next'],
    record: call('practice:record') as PmpApi['practice']['record']
  },
  flags: {
    add: call('flags:add') as PmpApi['flags']['add'],
    list: call('flags:list') as PmpApi['flags']['list'],
    exportJson: call('flags:exportJson') as PmpApi['flags']['exportJson']
  },
  settings: {
    get: call('settings:get') as PmpApi['settings']['get'],
    set: call('settings:set') as PmpApi['settings']['set']
  }
}

contextBridge.exposeInMainWorld('pmp', api)
