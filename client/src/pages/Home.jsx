import axios from 'axios'
import React, { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'

const Home = () => {
    const [posts, setPosts] = useState([])
    const [status, setStatus] = useState('Загрузка…')
    const cat = useLocation().search

    useEffect(() => {
        let active = true
        setStatus("Загрузка…")
        const fetchDate = async () => {
            try {
                const res = await axios.get('/posts' + cat)
                if (!active) return
                setPosts(res.data)
                setStatus(res.data.length ? '' : cat ? 'В этом разделе пока нет сценариев.' : 'Готовим первые сценарии праздников.')
            } catch (error) {
                if (active) setStatus('Не удалось загрузить сценарии. Попробуйте обновить страницу.')
            }
        }
        fetchDate()
        return () => { active = false }
    }, [cat])

    const getText = (html) => {
        const doc = new DOMParser().parseFromString(html, 'text/html')
        doc.body.querySelectorAll('p,br,li,h1,h2,h3,div').forEach(el=>el.after(' '))
        return doc.body.textContent.replace(/\s+/g,' ').trim()
    }

    return (
        <div className='home'>
            <div className='posts'>
                {status && <p role="status" style={{padding:'4rem 1rem',textAlign:'center',color:'#008783',fontSize:'1.4rem'}}>{status}</p>}
                {!status && posts.map((post) => {
                    return (
                        <div className='post' key={post.id}>
                            {post.img && <div className='img'><img src={`/pictures/${post.img}`} alt='' /></div>}
                            <div className='content'>
                                <Link className='link' to={'/post/' + post.id}>
                                    <h2>{post.title}</h2>
                                </Link>
                                <p className='contentDesc'>{getText(post.desc).slice(0,240)}{getText(post.desc).length > 240 ? '…' : ''}</p>
                                <Link className='link' to={'/post/' + post.id}>
                                    <button>{post.publication === 'excerpt' ? 'Читать начало' : 'Читать полностью'}</button>
                                </Link>
                            </div>
                        </div>
                    )
                })}
            </div>
        </div>
    )
}

export default Home
