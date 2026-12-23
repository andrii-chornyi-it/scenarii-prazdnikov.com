import React, { useContext, useEffect, useState } from 'react'
import Edit from '../img/edit.png'
import Delete from '../img/delete.png'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import Menu from '../components/Menu'
import axios from 'axios'
import moment from 'moment'
import { AuthContext } from '../context/authContext.js'
import DOMPurify from "dompurify";

const Single = () => {
    const location = useLocation()
    const navigate = useNavigate()
    const postId = location.pathname.split('/')[2]
    const { currentUser } = useContext(AuthContext)
    const [post, setPost] = useState(null)
    const [error,setError] = useState('')

    useEffect(() => {
        let active = true
        setError('')
        setPost(null)
        const fetchData = async () => {
            try {
                const res = await axios.get('/posts/' + postId)
                if (active) setPost(res.data)
            } catch (error) {
                if (active) setError(error.response?.status === 404 ? 'Сценарий не найден' : 'Не удалось загрузить сценарий')
            }
        }
        fetchData()
        return () => { active = false }
    }, [postId])

    if (error) return <p>{error}</p>
    if (!post) return <p>Загрузка…</p>
    const handleDelete = async () => {
        try {
            if (!window.confirm('Удалить этот сценарий?')) return
            await axios.delete('/posts/' + postId)
            navigate('/')
        } catch (error) {
            console.log(error)
        }
    }
    return (
        <div className='single'>
            <div className='content'>
                {post.img && <img src={`/pictures/${post.img}`} alt='' />}
                <div className='user'>
                    {post.userImg && <img src={`/avatars/${post.userImg}`} alt='' />}
                    <div className='info'>
                        <span>{post?.username}</span>
                        <p>{moment(post.date).format("DD.MM.YYYY")}</p>
                    </div>
                    {currentUser?.username === post.username && (
                        <div className='edit'>
                            <Link to={`/write?edit=2`} state={post}>
                                <img src={Edit} alt='' />
                            </Link>

                            <img onClick={handleDelete} src={Delete} alt='' />
                        </div>
                    )}
                </div>
                <h1>{post.title}</h1>
                <div
                    dangerouslySetInnerHTML={{
                        __html: DOMPurify.sanitize(post.desc),
                    }}
                ></div>
            </div>
            <div className='menu'>
                <Menu cat={post.cat} postId={postId}/>
            </div>
        </div>
    )
}

export default Single
