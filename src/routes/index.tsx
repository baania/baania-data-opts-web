import { Routes, Route, Navigate } from 'react-router-dom'
import AuthLayout from '../layouts/AuthLayout'
import DashboardLayout from '../layouts/DashboardLayout'
import ProtectedRoute from '../components/ProtectedRoute'
import Login from '../pages/Login'
import Profile from '../pages/Profile'
import CreateProject from '../pages/projects/CreateProject'
import ListProject from '../pages/projects/ListProject'
import UpdateProject from '../pages/projects/UpdateProject'
import ListDeveloper from '../pages/developers/ListDeveloper'
import CreateUnittype from '../pages/unittypes/CreateUnittype'
import ListUnittype from '../pages/unittypes/ListUnittype'
import ListArticle from '../pages/articles/ListArticle'
import CreateArticle from '../pages/articles/CreateArticle'

export default function AppRoutes() {
  return (
    <Routes>
      {/* Public Routes */}
      <Route element={<AuthLayout />}>
        <Route path='/login' element={<Login />} />
      </Route>

      {/* Protected Routes */}
      <Route element={<ProtectedRoute />}>
        <Route element={<DashboardLayout />}>
          <Route path='/profile' element={<Profile />} />
          <Route path='/' element={<Navigate to='/profile' replace />} />
          <Route path='/projects' element={<ListProject />} />
          <Route path='/developers' element={<ListDeveloper />} />
          <Route path='/create-project' element={<CreateProject />} />
          <Route path='/edit-project/:id' element={<UpdateProject />} />
          <Route path='/unittypes' element={<ListUnittype />} />
          <Route
            path='/create-unittype/:projectId'
            element={<CreateUnittype />}
          />
          <Route path='/edit-unittype/:id' element={<CreateUnittype />} />
          <Route path='/articles' element={<ListArticle />} />
          <Route path='/create-article' element={<CreateArticle />} />
          <Route path='/edit-article/:id' element={<CreateArticle />} />
        </Route>
      </Route>

      {/* Fallback */}
      <Route path='*' element={<Navigate to='/login' replace />} />
    </Routes>
  )
}
