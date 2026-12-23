import 'dotenv/config'
import mysql from 'mysql2/promise'
import { readFileSync } from 'node:fs'

const password = process.env.MYSQL_PASSWORD_FILE
    ? readFileSync(process.env.MYSQL_PASSWORD_FILE, 'utf8').trim()
    : process.env.MYSQL_PASSWORD
if (!password) throw Error('Missing database password')
export const db = mysql.createPool({
    host: '127.0.0.1',
    user: process.env.MYSQL_USER || 'scenarii_app',
    database: process.env.MYSQL_DATABASE || 'scenarii_db',
    password, connectionLimit: 5, charset: 'utf8mb4', timezone: 'Z'
})