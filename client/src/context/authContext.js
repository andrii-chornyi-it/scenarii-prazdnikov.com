import axios from 'axios'
import { createContext, useEffect, useState } from 'react'

export const AuthContext = createContext()
export const AuthContextProvider = ({ children }) => {
    const [currentUser, setCurrentUser] = useState(null)
    const [ready, setReady] = useState(false)
    useEffect(() => {
        let alive = true
        axios.get('/auth/session').then(({data}) => {
            if (alive) setCurrentUser(data)
        }).catch(() => {}).finally(() => { if (alive) setReady(true) })
        return () => { alive = false }
    }, [])
    const login = async inputs => {
        const { data } = await axios.post('/auth/login', inputs)
        setCurrentUser(data)
    }
    const logout = async () => {
        await axios.post('/auth/logout')
        setCurrentUser(null)
    }
    return <AuthContext.Provider value={{currentUser, ready, login, logout}}>{children}</AuthContext.Provider>
}
