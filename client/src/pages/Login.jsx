import React, { useContext, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { AuthContext } from '../context/authContext.js'

const Login = () => {
    const [inputs, setInputs] = useState({
        username: '',
        password: '',
    })
    const [error, setError] = useState(null)

    const handleChange = (e) => {
        setInputs((prev) => ({ ...prev, [e.target.name]: e.target.value }))
    }
    const navigate = useNavigate()
    const { login } = useContext(AuthContext)

    const handleSubmit = async (e) => {
        e.preventDefault()
        try {
            await login(inputs)
            navigate('/')
        } catch (err) {
            setError(err.response?.status===429 ? 'Повторите через 10 минут' : 'Не удалось войти. Проверьте имя и пароль.')
        }
    }
    return (
        <div className='auth'>
            <h1>Вход в аккаунт</h1>
            <form onSubmit={handleSubmit}>
                <input type='text' placeholder='username' name='username' onChange={handleChange} />
                <input
                    type='password'
                    placeholder='password'
                    name='password'
                    onChange={handleChange}
                />
                <button type='submit'>Войти</button>
                {error && <p className='errmsg'>{error}</p>}
                
                <p>
                    <Link className='link' to='/'>
                        Главная страница
                    </Link>
                </p>
            </form>
        </div>
    )
}

export default Login
