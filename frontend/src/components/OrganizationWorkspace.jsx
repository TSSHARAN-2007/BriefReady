import { useEffect, useState } from 'react'
import { FolderKanban, Loader2, Plus, RefreshCw, Save, Users } from 'lucide-react'
import { createOrganization, createProject, joinOrganization, listOrganizations, listProjects, renameProject, sendOrganizationCode } from '../auth'

export default function OrganizationWorkspace({ session, onProjectChange }) {
  const [open, setOpen] = useState(false)
  const [organizations, setOrganizations] = useState([])
  const [organizationId, setOrganizationId] = useState('')
  const [projects, setProjects] = useState([])
  const [projectId, setProjectId] = useState('')
  const [newName, setNewName] = useState('')
  const [rename, setRename] = useState('')
  const [organizationName, setOrganizationName] = useState('')
  const [joinCode, setJoinCode] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const activeProject = projects.find((project) => project.id === projectId)

  const refreshOrganizations = async () => {
    const rows = await listOrganizations(session)
    setOrganizations(rows || [])
    if (organizationId && !(rows || []).some((item) => item.id === organizationId)) setOrganizationId('')
  }
  const refreshProjects = async (orgId = organizationId) => {
    const rows = await listProjects(session, orgId || null)
    setProjects(rows || [])
    const keep = (rows || []).some((item) => item.id === projectId)
    const chosen = keep ? projectId : (rows?.[0]?.id || '')
    setProjectId(chosen)
    onProjectChange(chosen || null)
    setRename((rows || []).find((item) => item.id === chosen)?.name || '')
  }

  useEffect(() => {
    if (!open) return
    let alive = true
    setBusy(true); setError('')
    listOrganizations(session).then(async (rows) => {
      if (!alive) return
      setOrganizations(rows || [])
      const current = organizationId && rows?.some((item) => item.id === organizationId) ? organizationId : ''
      if (!organizationId) setOrganizationId('')
      const items = await listProjects(session, current || null)
      if (!alive) return
      setProjects(items || [])
      const chosen = items?.find((item) => item.id === projectId)?.id || items?.[0]?.id || ''
      setProjectId(chosen); onProjectChange(chosen || null)
      setRename(items?.find((item) => item.id === chosen)?.name || '')
    }).catch((err) => { if (alive) setError(err.message || 'Could not load workspaces.') })
      .finally(() => { if (alive) setBusy(false) })
    return () => { alive = false }
  }, [open, session?.access_token])

  const run = async (action) => {
    setBusy(true); setError('')
    try { await action() }
    catch (err) { setError(err.message || 'Could not update the workspace.') }
    finally { setBusy(false) }
  }
  const changeOrganization = async (value) => {
    setOrganizationId(value)
    setProjectId(''); setProjects([]); onProjectChange(null)
    await run(() => refreshProjects(value))
  }
  const addProject = async (event) => {
    event.preventDefault()
    await run(async () => {
      await createProject(session, organizationId || null, newName)
      setNewName('')
      await refreshProjects()
    })
  }
  const saveRename = async (event) => {
    event.preventDefault()
    if (!projectId) return
    await run(async () => {
      await renameProject(session, projectId, rename)
      await refreshProjects()
    })
  }
  const addOrganization = async (event) => {
    event.preventDefault(); setNotice('')
    await run(async () => {
      const org = await createOrganization(session, organizationName)
      setOrganizationName('')
      setOrganizationId(org.organization_id)
      try {
        await sendOrganizationCode(session, org)
        setNotice(`Join code emailed to ${session.user.email}.`)
      } catch (err) {
        setNotice(`Email needs setup. Share this new code securely: ${org.invite_code}. ${err.message || ''}`)
      }
      await refreshOrganizations()
      await refreshProjects(org.organization_id)
    })
  }
  const addMember = async (event) => {
    event.preventDefault(); setNotice('')
    await run(async () => {
      const joined = await joinOrganization(session, joinCode)
      setJoinCode(''); setOrganizationId(joined.organization_id)
      setNotice(`Joined ${joined.organization_name}.`)
      await refreshOrganizations()
      await refreshProjects(joined.organization_id)
    })
  }

  return <>
    <button type="button" className="ghost-button" onClick={() => setOpen(true)} disabled={!session?.user}><Users className="h-4 w-4" /> Team workspace</button>
    {open && <div className="fixed inset-0 z-[65] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm" onMouseDown={(event) => event.target === event.currentTarget && setOpen(false)}>
      <section className="w-full max-w-lg rounded-2xl border border-[#00e5cc]/25 bg-[#111518] p-5 shadow-2xl">
        <div className="flex items-start justify-between gap-3"><div><span className="section-code">SAVED WORKSPACE</span><h2 className="mt-1 text-lg font-bold text-white">Projects and teams</h2><p className="mt-1 text-xs text-zinc-400">Select a project to save new briefs where its members can work on them.</p></div><button type="button" className="rounded-lg px-2 py-1 text-zinc-400 hover:bg-white/10" onClick={() => setOpen(false)} aria-label="Close team workspace">✕</button></div>
        <div className="mt-4 space-y-3">
          <label className="block text-xs font-semibold text-zinc-300">Workspace
            <select value={organizationId} onChange={(event) => changeOrganization(event.target.value)} className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#0b0b0d] px-3 py-2.5 text-sm text-white">
              <option value="">Personal</option>{organizations.map((org) => <option key={org.id} value={org.id}>{org.name} · {org.member_count}/25</option>)}
            </select>
          </label>
          <div className="grid gap-2 sm:grid-cols-2">
            <form onSubmit={addOrganization} className="space-y-2 rounded-xl border border-white/10 bg-white/[.025] p-3"><label className="block text-[11px] font-semibold text-zinc-300">Create organization<input required minLength={2} maxLength={80} value={organizationName} onChange={(event) => setOrganizationName(event.target.value)} placeholder="Organization name" className="mt-1.5 w-full rounded-lg border border-white/10 bg-black/30 px-2.5 py-2 text-xs text-white" /></label><button type="submit" disabled={busy || !organizationName.trim()} className="ghost-button w-full justify-center"><Plus className="h-3.5 w-3.5" /> Create and email code</button></form>
            <form onSubmit={addMember} className="space-y-2 rounded-xl border border-white/10 bg-white/[.025] p-3"><label className="block text-[11px] font-semibold text-zinc-300">Join organization<input required minLength={6} maxLength={6} value={joinCode} onChange={(event) => setJoinCode(event.target.value.toUpperCase().replace(/[^A-Z2-9]/g, ''))} placeholder="6-character code" className="mt-1.5 w-full rounded-lg border border-white/10 bg-black/30 px-2.5 py-2 text-xs uppercase tracking-[.2em] text-white" /></label><button type="submit" disabled={busy || joinCode.length !== 6} className="ghost-button w-full justify-center"><Users className="h-3.5 w-3.5" /> Join team</button></form>
          </div>
          <label className="block text-xs font-semibold text-zinc-300">Project
            <select value={projectId} onChange={(event) => { const id = event.target.value; setProjectId(id); onProjectChange(id || null); setRename(projects.find((p) => p.id === id)?.name || '') }} className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#0b0b0d] px-3 py-2.5 text-sm text-white">
              <option value="">Select a project</option>{projects.map((project) => <option key={project.id} value={project.id}>{project.name}</option>)}
            </select>
          </label>
          {activeProject && <form onSubmit={saveRename} className="flex gap-2"><input aria-label="Rename selected project" value={rename} onChange={(event) => setRename(event.target.value)} maxLength={100} className="min-w-0 flex-1 rounded-xl border border-white/10 bg-[#0b0b0d] px-3 py-2 text-xs text-white" /><button type="submit" className="ghost-button" disabled={busy || !rename.trim()}><Save className="h-3.5 w-3.5" /> Rename</button></form>}
          <form onSubmit={addProject} className="flex gap-2"><input aria-label="New project name" required maxLength={100} value={newName} onChange={(event) => setNewName(event.target.value)} placeholder="New project name" className="min-w-0 flex-1 rounded-xl border border-white/10 bg-[#0b0b0d] px-3 py-2 text-xs text-white" /><button type="submit" className="ghost-button" disabled={busy || !newName.trim()}><Plus className="h-3.5 w-3.5" /> Create project</button></form>
          <div className="flex items-center justify-between rounded-xl border border-white/5 bg-white/[.03] px-3 py-2 text-[10px] text-zinc-400"><span className="flex items-center gap-2"><FolderKanban className="h-3.5 w-3.5" />{organizationId ? 'Shared by organization members' : 'Private to your account'}</span><button type="button" onClick={() => run(async () => { await refreshOrganizations(); await refreshProjects() })} aria-label="Refresh workspaces" className="p-1 hover:text-white"><RefreshCw className={`h-3.5 w-3.5 ${busy ? 'animate-spin' : ''}`} /></button></div>
          {busy && <p className="flex items-center gap-2 text-xs text-zinc-400"><Loader2 className="h-3.5 w-3.5 animate-spin" /> Updating workspace…</p>}
          {notice && <p role="status" className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-200">{notice}</p>}
          {error && <p role="alert" className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">{error}</p>}
          {organizations.length === 0 && <p className="text-[11px] text-zinc-500">Create or join an organization from the account menu to collaborate. Teams can have up to 25 members.</p>}
        </div>
      </section>
    </div>}
  </>
}

