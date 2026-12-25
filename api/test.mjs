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
const post = {publication:'full',title:'Новый год 🎄',desc:'<p>Зимняя сказка</p>',cat:'newyearholid'}
const {id} = await (await request('POST','/posts',201,post)).json()
assert.equal((await (await request('GET','/posts/'+id,200)).json()).title,post.title)
assert.equal((await (await request('GET','/posts?cat=newyearholid',200)).json()).length,1)
await request('PUT','/posts/'+id,204,{...post,title:'Сказка'})
assert.equal((await (await request('GET','/posts/'+id,200)).json()).requestEmail,undefined)
await request('PUT','/posts/'+id,400,{...post,publication:'unknown'})
await request('PUT','/posts/'+id,204,{...post,publication:'excerpt',desc:'Начало',privateText:'NEVER_PUBLIC'})
const ownerCookie = cookie
cookie = ''
const excerpt = await (await request('GET','/posts/'+id,200)).json()
assert.equal(excerpt.publication,'excerpt')
assert.equal(excerpt.requestEmail,'editor@example.org')
assert.equal(excerpt.desc,'Начало')
assert.ok(!JSON.stringify(excerpt).includes('NEVER_PUBLIC'))
assert.ok(!(await (await request('GET','/posts',200)).text()).includes('NEVER_PUBLIC'))
await request('PUT','/posts/'+id,401,post)
cookie = ownerCookie
const publicUrl = 'http://127.0.0.1:8801'
const page = await (await fetch(publicUrl+'/post/'+id)).text()
assert.ok(page.includes('Начало') && !page.includes('NEVER_PUBLIC') && !page.includes('noindex'))
assert.ok(page.includes('rel="canonical" href="'+origin+'/post/'+id+'"'))
assert.ok((await (await fetch(publicUrl+'/')).text()).includes('href="/post/'+id+'"'))
assert.ok((await (await fetch(publicUrl+'/sitemap.xml')).text()).includes(origin+'/post/'+id+'<'))
assert.ok((await (await fetch(publicUrl+'/robots.txt')).text()).includes(origin+'/sitemap.xml'))
assert.equal((await fetch(base+'/posts')).headers.get('x-robots-tag'),'noindex')
const file = new FormData()
file.append('picture',new Blob([Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=','base64')],{type:'image/png'}),'one.png')
const img = await (await request('POST','/upload',201,file)).json()
assert.match(img,/\.webp$/)
const response=await fetch(new URL('/pictures/'+img,base))
assert.equal(response.status,200)
assert.equal(response.headers.get('content-type'),'image/webp')
const original='originals/'+img.replace('.webp','.png')
assert.equal((await fetch(new URL('/'+original,base))).status,404)
const {readFile}=await import('node:fs/promises')
assert.deepEqual(await readFile(process.env.MEDIA_DIR+'/'+original),Buffer.from(await file.get('picture').arrayBuffer()))
await request('PUT','/posts/'+id,204,{...post,img})
assert.equal((await fetch(publicUrl+'/pictures/'+img.replace('.webp','-full.webp'))).status,200)
const details=await (await request('GET','/rights/'+img,200)).json()
assert.ok(details.full)
await request('PUT','/posts/'+id,204,{...post,img,rights:{artist:'Test',stock:'123',license:'Standard',licensed:'2025-01-01',alt:'Snow'}})
const view=await (await fetch(publicUrl+'/post/'+id)).text()
assert.ok(view.includes('ImageObject')&&view.includes('Test / Shutterstock')&&!view.includes('2025-01-01'))
assert.ok((await (await fetch(publicUrl+'/sitemap.xml')).text()).includes('-full.webp'))
const invalid=new FormData()
invalid.append('picture',new Blob(['not a photo']),'bad.jpg')
await request('POST','/upload',422,invalid)
await request('DELETE','/posts/'+id,204)
assert.equal((await fetch(publicUrl+'/pictures/'+img.replace('.webp','-full.webp'))).status,404)
await request('GET','/posts/'+id,404)
assert.equal((await fetch(publicUrl+'/post/'+id)).status,404)
assert.ok(!(await (await fetch(publicUrl+'/sitemap.xml')).text()).includes('/post/'+id+'<'))
await request('POST','/auth/logout',204)
await request('POST','/posts',401,post)
console.log('Reader, owner, UTF-8 CRUD, media and logout passed')
