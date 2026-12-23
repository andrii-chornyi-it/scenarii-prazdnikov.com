import assert from 'node:assert/strict'
const base = 'http://127.0.0.1:8801/api'
const origin = 'https://scenarii-prazdnikov.com'
let cookie = ''
async function request(method,path,status,body) {
    const headers = {origin,cookie}
    if (body && !(body instanceof FormData)) {
        headers['content-type'] = 'application/json'
        body = JSON.stringify(body)
    }
    const res = await fetch(base+path,{method,headers,body})
    assert.equal(res.status,status,method+' '+path+' '+res.status)
    return res
}
assert.deepEqual(await (await request('GET','/posts',200)).json(),[])
await request('POST','/posts',401,{})
await request('POST','/upload',401)
await request('POST','/auth/register',401,{})
const login = await request('POST','/auth/login',200,{username:'editor',password:process.env.TEST_PASSWORD})
cookie = login.headers.get('set-cookie').split(';')[0]
assert.equal((await (await request('GET','/auth/session',200)).json()).username,'editor')
const post = {title:'Новый год 🎄',desc:'<p>Зимняя сказка</p>',cat:'newyearholid'}
const {id} = await (await request('POST','/posts',201,post)).json()
assert.equal((await (await request('GET','/posts/'+id,200)).json()).title,post.title)
assert.equal((await (await request('GET','/posts?cat=newyearholid',200)).json()).length,1)
await request('PUT','/posts/'+id,204,{...post,title:'Сказка'})
const file = new FormData()
file.append('picture',new Blob([Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=','base64')],{type:'image/png'}),'one.png')
const img = await (await request('POST','/upload',201,file)).json()
assert.equal((await fetch(new URL('/pictures/'+img,base))).status,200)
await request('DELETE','/posts/'+id,204)
await request('GET','/posts/'+id,404)
await request('POST','/auth/logout',204)
await request('POST','/posts',401,post)
console.log('Reader, owner, UTF-8 CRUD, media and logout passed')
