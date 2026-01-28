import { BrowserRouter, Routes, Route, Navigate, Outlet } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import Layout from './components/Layout';
import Dashboard from './pages/Dashboard';
import PublishedPapers from './pages/PublishedPapers';
import UnderReview from './pages/UnderReview';
import InPreparation from './pages/InPreparation';
import Projects from './pages/Projects';
import Tools from './pages/Tools';
import Login from './pages/Login';
import Register from './pages/Register';

const queryClient = new QueryClient();

const PrivateRoute = () => {
  const { isAuthenticated, isLoading } = useAuth();
  
  if (isLoading) return <div>Loading...</div>;
  
  return isAuthenticated ? <Outlet /> : <Navigate to="/login" />;
};

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <AuthProvider>
          <BrowserRouter>
            <Routes>
              <Route path="/login" element={<Login />} />
              <Route path="/register" element={<Register />} />
              
              <Route element={<PrivateRoute />}>
                <Route path="/" element={<Layout />}>
                  <Route index element={<Dashboard />} />
                  <Route path="published" element={<PublishedPapers />} />
                  <Route path="under-review" element={<UnderReview />} />
                  <Route path="in-preparation" element={<InPreparation />} />
                  <Route path="projects" element={<Projects />} />
                  <Route path="tools" element={<Tools />} />
                </Route>
              </Route>
            </Routes>
          </BrowserRouter>
        </AuthProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}

export default App;