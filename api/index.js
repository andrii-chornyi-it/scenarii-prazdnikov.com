import express from 'express'
import cookieParser from 'cookie-parser'
import bcrypt from 'bcryptjs'
import { randomBytes, randomUUID } from 'node:crypto'
import { mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import fileUpload from 'express-fileupload'
import { db } from './db.js'

const app = express()
const media = path.resolve(process.env.MEDIA_DIR || '/srv/media/scenarii')
const categories = new Set(['childholid','newyearholid','profholid','sportholid','publholid'])
const origins = new Set(['https://scenarii-prazdnikov.com','https://www.scenarii-prazdnikov.com'])
const run = fn => (req,res,next) => Promise.resolve(fn(req,res)).catch(next)
const sessions = new Map()
const cookie = '__Host-editor'
const ttl = 8 * 3600000
const options = { httpOnly:true, secure:true, sameSite:'lax', path:'/' }
const active = req => (sessions.get(req.cookies[cookie]) || 0) > Date.now()
const bad = res => res.status(400).json('Проверьте данные')
const missing = res => res.status(404).json('Сценарий не найден')
const validId = id => /^[1-9][0-9]{0,9}$/.test(id)
const imageName = s => typeof s === 'string' && /^[a-f0-9-]{36}\.(jpg|png)$/.test(s)
const attempts = new Map()
setInterval(() => {
    for (const [k,v] of sessions) if (v <= Date.now()) sessions.delete(k)
    for (const [k,v] of attempts) if (v.until <= Date.now()) attempts.delete(k)
},60000).unref()

app.disable('x-powered-by')
app.set('trust proxy','loopback')
app.use(cookieParser())
app.use((req,res,next) => {
    res.set('X-Content-Type-Options','nosniff')
    if (req.path.startsWith('/api/')) res.set('Cache-Control','no-store')
    if (!['GET','HEAD'].includes(req.method)) {
        if (!origins.has(req.headers.origin)) return res.sendStatus(403)
        if (req.path !== '/api/auth/login' && !active(req)) return res.sendStatus(401)
    }
    next()
})
app.use(express.json({limit:'1mb'}))
app.get('/api/health', run(async (req,res) => {
    await db.query('SELECT p.id,u.username FROM posts p JOIN users u ON p.uid=u.id LIMIT 0')
    res.json({ok:true})
}))
app.get('/api/auth/session',run(async (req,res)=>{
    if (!active(req)) return res.json(null)
    const [rows] = await db.execute('SELECT id,username,img FROM users WHERE id=1')
    res.json(rows[0] || null)
}))
app.post('/api/auth/login',run(async (req,res)=>{
    const {username,password} = req.body || {}
    const key = req.ip
    let a = attempts.get(key)
    if (!a || a.until <= Date.now()) attempts.set(key,a={n:0,until:Date.now()+600000})
    if (++a.n > 10) return res.status(429).json('Попробуйте через 10 минут')
    const [rows] = await db.execute('SELECT * FROM users WHERE id=1')
    const u = rows[0]
    if (!u || username!==u.username || typeof password!=='string' || Buffer.byteLength(password)>72 || !await bcrypt.compare(password,u.password))
        return res.status(401).json('Проверьте имя и пароль')
    attempts.delete(key)
    sessions.delete(req.cookies[cookie])
    const sid = randomBytes(32).toString('hex')
    sessions.set(sid,Date.now()+ttl)
    res.cookie(cookie,sid,{...options,maxAge:ttl}).json({id:u.id,username:u.username,img:u.img})
}))
app.post('/api/auth/logout',(req,res)=>{
    sessions.delete(req.cookies[cookie])
    res.clearCookie(cookie,options).sendStatus(204)
})
app.get('/api/posts',run(async(req,res)=>{
    const {cat} = req.query
    if (cat && !categories.has(cat)) return bad(res)
    const [rows] = await db.execute('SELECT * FROM posts'+(cat?' WHERE cat=?':'')+' ORDER BY date DESC,id DESC',cat?[cat]:[])
    res.json(rows)
}))
app.get('/api/posts/:id',run(async(req,res)=>{
    if (!validId(req.params.id)) return missing(res)
    const [rows] = await db.execute('SELECT p.*,u.username,u.img AS userImg FROM posts p JOIN users u ON p.uid=u.id WHERE p.id=?',[req.params.id])
    return rows.length ? res.json(rows[0]) : missing(res)
}))
const save = run(async(req,res)=>{
    const {title,desc,cat,img} = req.body || {}
    if (typeof title!=='string' || !title.trim() || title.length>255 || typeof desc!=='string' || !desc.trim() || !categories.has(cat) || (img && !imageName(img))) return bad(res)
    if (req.method==='POST') {
        const [r] = await db.execute('INSERT INTO posts(title,`desc`,cat,img,uid) VALUES (?,?,?,?,1)',[title.trim(),desc,cat,img||null])
        return res.status(201).json({id:r.insertId})
    }
    if (!validId(req.params.id)) return missing(res)
    const [r] = await db.execute('UPDATE posts SET title=?,`desc`=?,cat=?,img=COALESCE(?,img) WHERE id=? AND uid=1',[title.trim(),desc,cat,img||null,req.params.id])
    return r.affectedRows ? res.sendStatus(204) : missing(res)
})
app.post('/api/posts',save)
app.put('/api/posts/:id',save)
app.delete('/api/posts/:id',run(async(req,res)=>{
    if (!validId(req.params.id)) return missing(res)
    const [r] = await db.execute('DELETE FROM posts WHERE id=? AND uid=1',[req.params.id])
    return r.affectedRows ? res.sendStatus(204) : missing(res)
}))
for (const [endpoint,field,folder] of [['upload','picture','pictures'],['avatar','avatar','avatars']]) {
    app.use('/'+folder,express.static(path.join(media,folder),{index:false,redirect:false}))
    app.post('/api/'+endpoint,fileUpload({limits:{fileSize:5*1024*1024,files:1},abortOnLimit:true}),run(async(req,res)=>{
        const bytes = req.files?.[field]?.data
        if (!Buffer.isBuffer(bytes)) return bad(res)
        const sig = bytes.subarray(0,8).toString('hex')
        const ext = sig.startsWith('ffd8ff')?'jpg':sig==='89504e470d0a1a0a'?'png':null
        if (!ext) return bad(res)
        const name = randomUUID()+'.'+ext
        await mkdir(path.join(media,folder),{recursive:true})
        await writeFile(path.join(media,folder,name),bytes,{flag:'wx'})
        res.status(201).json(name)
    }))
}
app.put('/api/update/avatar',run(async(req,res)=>{
    if (!imageName(req.body?.img)) return bad(res)
    await db.execute('UPDATE users SET img=? WHERE id=1',[req.body.img])
    res.sendStatus(204)
}))
app.use((err,req,res,next)=>{
    console.error('Request failed',err.code || err.name)
    res.status(err.status===413?413:err.status===400?400:500).json('Ошибка при обработке запроса')
})
app.listen(Number(process.env.PORT || 8801),'127.0.0.1')
