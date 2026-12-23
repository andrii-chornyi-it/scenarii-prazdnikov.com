import './app.css'
import './style.scss'
import { createBrowserRouter, RouterProvider, Outlet } from 'react-router-dom'
import { useContext } from 'react'
import { Navigate } from 'react-router-dom'
import { AuthContext } from './context/authContext'
import Navbar from './components/Navbar'
import Footer from './components/Footer'
import Login from './pages/Login'
import Single from './pages/Single'
import Home from './pages/Home'
import Write from './pages/Write'
import AvatarChange from './pages/AvatarChange'

function Editor({ children }) {
    const { currentUser, ready } = useContext(AuthContext)
    if (!ready) return null
    return currentUser ? children : <Navigate to="/login" replace />
}

const Layout = () => {
    return (
        <>
            <Navbar />
            <Outlet />
            <Footer />
        </>
    )
}

const router = createBrowserRouter([
    {
        path: '/',
        element: <Layout />,
        children: [
            {
                path: '/',
                element: <Home />,
            },
            {
                path: '/post/:id',
                element: <Single />,
            },
            {
                path: '/write',
                element: <Editor><Write /></Editor>,
            },
        ],
    },
    {
        path: '/login',
        element: <Login />,
    },
    {
        path: '/avatarchange',
        element: <Editor><AvatarChange /></Editor>,
    },
])

function App() {
    return (
        <div className='app'>
            <div className='container'>
                <RouterProvider router={router} />
            </div>
        </div>
    )
}

export default App
