import { useState } from 'react'
import AppVisual from './AppVisual'
import FunctionalApp from './FunctionalApp'

export default function App() {
  const [workspaceOpen, setWorkspaceOpen] = useState(false)
  const [initialRequest, setInitialRequest] = useState('')

  if (workspaceOpen) {
    return (
      <FunctionalApp
        initialRequest={initialRequest}
        onReturn={() => setWorkspaceOpen(false)}
      />
    )
  }

  return (
    <AppVisual
      onAnalyze={(request) => {
        setInitialRequest(request)
        setWorkspaceOpen(true)
      }}
      onOpenWorkspace={() => {
        setInitialRequest('')
        setWorkspaceOpen(true)
      }}
    />
  )
}
