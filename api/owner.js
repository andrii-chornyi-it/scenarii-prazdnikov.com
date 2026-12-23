import { db } from './db.js'
import bcrypt from 'bcryptjs'
import { readFileSync } from 'node:fs'

// Password comes from a pipe, never from argv or a deployment artifact.
try {
    const password = readFileSync(0,'utf8').replace(/\r?\n$/, '')
    if (password.length < 14 || Buffer.byteLength(password) > 72) throw Error('Use 14 characters minimum, up to 72 bytes')
    await db.execute("INSERT INTO users (id,username,password) VALUES (1,'editor',?)", [await bcrypt.hash(password,12)])
    console.log('Editor created')
} finally { await db.end() }