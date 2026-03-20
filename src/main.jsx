import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import QuizMaker from './QuizMaker.jsx'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <QuizMaker />
  </StrictMode>,
)
