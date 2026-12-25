export type Progress = {
  version: 1
  completed: string[]
  resetPending: boolean
}

export const emptyProgress = (): Progress => ({
  version: 1,
  completed: [],
  resetPending: false,
})

export async function openProgress() {
  const db = await new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open('abaddon-progress', 1)
    request.onupgradeneeded = () => request.result.createObjectStore('floors')
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
  const key = 'default/ground-floor'
  return {
    read() {
      return new Promise<Progress>((resolve, reject) => {
        const request = db.transaction('floors').objectStore('floors').get(key)
        request.onsuccess = () => {
          const value: Progress | undefined = request.result
          if (!value) resolve(emptyProgress())
          else if (
            value.version === 1 &&
            Array.isArray(value.completed) &&
            value.completed.every((id) => typeof id === 'string') &&
            typeof value.resetPending === 'boolean'
          )
            resolve(value)
          else reject(new Error('Unsupported progress save.'))
        }
        request.onerror = () => reject(request.error)
      })
    },
    save(value: Progress) {
      return new Promise<void>((resolve, reject) => {
        const tx = db.transaction('floors', 'readwrite')
        tx.oncomplete = () => resolve()
        tx.onabort = () =>
          reject(tx.error ?? new Error('Progress could not be saved.'))
        tx.objectStore('floors').put(value, key)
      })
    },
    close: () => db.close(),
  }
}
