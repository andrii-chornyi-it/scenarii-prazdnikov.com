import axios from 'axios'
import React, { useEffect, useState } from 'react'
import ReactQuill from 'react-quill'
import 'react-quill/dist/quill.snow.css'
import { useLocation, useNavigate } from 'react-router-dom'

const Write = () => {
    const state = useLocation().state
    const navigate = useNavigate()

    const [errorMsg,setErrorMsg] = useState('')
    const [value, setValue] = useState(state?.desc || '')
    const [title, setTitle] = useState(state?.title || '')
    const [file, setFile] = useState(null)
    const [cat, setCat] = useState(state?.cat || '')

    const [publication,setPublication] = useState(state?.publication || 'full')
    const [canRequest,setCanRequest] = useState(false)
    useEffect(() => {
        axios.get('/publication').then(r=>setCanRequest(r.data.canRequest)).catch(()=>setCanRequest(false))
    }, [])

    const [busy,setBusy] = useState(false)
    const upload = async () => {
        try {
            const formData = new FormData()
            formData.append('picture', file)
            const res = await axios.post('/upload', formData)
            return res.data
        } catch (error) {
            const messages = {
                401:'Войдите заново в другой вкладке и повторите загрузку.',
                413:'Слишком большой файл. Максимум 50 МБ.',
                422:'Нужен JPEG или PNG до 100 мегапикселей. Проверьте файл.',
                429:'Уже обрабатывается фото. Попробуйте через минуту.'
            }
            setErrorMsg(messages[error.response?.status] || 'Не удалось обработать фото. Повторите попытку.')
        }
    }

    const handleClick = async (e) => {
        e.preventDefault()
        if (!title.trim() || !cat || !value || value === '<p><br></p>') {setErrorMsg('Заполните заголовок, текст и категорию.'); return}
        if (publication === 'excerpt' && (!canRequest || !window.confirm('Весь текст в редакторе будет виден читателям. Вы оставили только начало сценария?'))) return
        if (busy) return
        if (file && file.size > 50*1024*1024) return setErrorMsg('Размер фотографии превышает 50 МБ.')
        setErrorMsg('')
        setBusy(true)
        try {
            const imgUrl = file ? await upload() : null
            if (file && !imgUrl) return
            const data = {title,desc:value,img:imgUrl || '',cat,publication}
            if (state) await axios.put('/posts/' + state.id,data)
            else await axios.post('/posts/',data)
        } catch (error) {
            setErrorMsg('Не удалось сохранить сценарий. Проверьте подключение и вход в аккаунт.')
            return
        } finally { setBusy(false) }
        navigate('/')
    }
    return (
        <div className='add'>
            <div className='content'>
                <input
                    type='text'
                    placeholder='Заголовок'
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                />
                <div className='editorContainer'>
                    <ReactQuill className='editor' theme='snow' value={value} onChange={setValue} />
                </div>
            </div>
            <div className='menu'>
                <div className='item'>
                    <h1>Опубликовать</h1>{errorMsg && <p role="alert">{errorMsg}</p>}
                    <label>Что увидит читатель?
                        <select style={{display:'block',width:'100%',padding:'8px',marginTop:'6px'}} value={publication} onChange={e=>setPublication(e.target.value)}>
                            <option value="full">Сценарий целиком</option>
                            <option value="excerpt" disabled={!canRequest}>Начало и запрос по почте</option>
                        </select>
                    </label>
                    {!canRequest && <small>Для публикации отрывков укажите почту на сервере.</small>}
                    {publication === 'excerpt' && <strong>Вставьте только начало. Всё содержимое редактора станет общедоступным.</strong>}
                    <input
                        type='file'
                        id='file'
                        accept='image/jpeg,image/png'
                        onChange={(e) => setFile(e.target.files[0])}
                    />
                    <label htmlFor='file' className='file'>
                        JPEG или PNG до 50 МБ · до 100 Мп
                    </label>
                    <div className='buttons'>
                        {/* <button>Сохранить как черновик</button> */}
                        <button disabled={busy} onClick={handleClick}>{busy ? 'Сохраняем…' : 'Опубликовать'}</button>
                    </div>
                </div>
                <div className='item'>
                    <h2>Категории</h2>
                    <div className='cat'>
                        <input
                            checked={cat === 'childholid'}
                            type='radio'
                            name='cat'
                            value='childholid'
                            id='childholid'
                            onChange={(e) => setCat(e.target.value)}
                        />
                        <label htmlFor='childholid'>Детские праздники</label>
                    </div>
                    <div className='cat'>
                        <input
                            checked={cat === 'newyearholid'}
                            type='radio'
                            name='cat'
                            value='newyearholid'
                            id='newyearholid'
                            onChange={(e) => setCat(e.target.value)}
                        />
                        <label htmlFor='newyearholid'>Новый Год</label>
                    </div>
                    <div className='cat'>
                        <input
                            checked={cat === 'profholid'}
                            type='radio'
                            name='cat'
                            value='profholid'
                            id='profholid'
                            onChange={(e) => setCat(e.target.value)}
                        />
                        <label htmlFor='profholid'>Профессиональные праздники</label>
                    </div>
                    <div className='cat'>
                        <input
                            checked={cat === 'sportholid'}
                            type='radio'
                            name='cat'
                            value='sportholid'
                            id='sportholid'
                            onChange={(e) => setCat(e.target.value)}
                        />
                        <label htmlFor='sportholid'>Спортивные праздники</label>
                    </div>
                    <div className='cat'>
                        <input
                            checked={cat === 'publholid'}
                            type='radio'
                            name='cat'
                            value='publholid'
                            id='publholid'
                            onChange={(e) => setCat(e.target.value)}
                        />
                        <label htmlFor='publholid'>Государственные праздники</label>
                    </div>
                </div>
            </div>
        </div>
    )
}

export default Write
