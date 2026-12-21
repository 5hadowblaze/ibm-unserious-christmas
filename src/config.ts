import example from './firebase.example.json'

// Only Firebase web app configuration belongs here. The local file is ignored.
const local = import.meta.glob<typeof example>('./firebase.json', { eager: true, import: 'default' })
export const firebaseConfig = local['./firebase.json']
export const configured = Boolean(firebaseConfig?.apiKey && firebaseConfig.apiKey !== example.apiKey)
