import { useEffect, useMemo, useState } from 'react'
import './App.css'
import FoodArt from './components/FoodArt'

type Venue = { id: string; name: string; dish: string; price: number; wait: number; eat: number; category: string; tag: string }
type Meta = { places: string[]; locations: string[]; venues: Venue[]; data_notice: string }
type Profile = { name: string; budget: number; tastes: string[]; dietary: string[] }
type Option = { venue: Venue; travel: number; wait: number; eat: number; back: number; buffer: number; total: number; arrival: string }
type Plan = { calculated_at: string; deadline: string; options: Option[] }
type Review = { id: number; venue_id: string; author: string; dish: string; paid: number; visited: string; rating: number; good: string; concern: string; demo: number; score: number; shared: string[] }
type Tab = 'plan' | 'reviews' | 'profile'
type PlanConfig = { start: string; return_to: string; deadline: string; buffer_minutes: number; budget: number | null }

const API = (import.meta.env.VITE_API_URL || 'http://localhost:8000').replace(/\/$/, '')
const TASTES = ['Cơm', 'Bún / phở', 'Bánh mì', 'Ăn cay', 'Ít cay', 'Ăn nhanh']
const DIETARY = ['Không yêu cầu', 'Ăn chay', 'Không đậu phộng', 'Không hải sản']
const money = (n: number) => new Intl.NumberFormat('vi-VN').format(n) + 'đ'
const clock = (s: string) => new Date(s).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Ho_Chi_Minh' })
const localTime = (minutes = 60) => new Date(Date.now() + minutes * 60000).toLocaleString('sv-SE').replace(' ', 'T').slice(0, 16)
const TODAY = new Date().toLocaleDateString('sv-SE')

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(API + path, { ...init, headers: { ...(init?.body ? { 'Content-Type': 'application/json' } : {}), ...init?.headers } })
  const data = await response.json()
  if (!response.ok) {
    if (typeof data.detail === 'string') throw new Error(data.detail)
    if (response.status === 422 && Array.isArray(data.detail)) {
      const field = String(data.detail[0]?.loc?.at(-1) ?? '')
      const messages: Record<string, string> = {
        deadline: 'Giờ cần quay lại không hợp lệ.',
        buffer_minutes: 'Thời gian đệm phải từ 0 đến 60 phút.',
        extra_wait: 'Thời gian chờ thêm phải từ 0 đến 180 phút.',
        wait_venue_id: 'Quán cần cập nhật thời gian chờ không hợp lệ.',
        budget: 'Mức chi phải là số nguyên từ 1 đến 1.000.000đ.',
        start: 'Vị trí hiện tại không hợp lệ.',
        return_to: 'Điểm cần quay lại không hợp lệ.',
      }
      throw new Error(messages[field] || 'Dữ liệu nhập chưa hợp lệ. Hãy kiểm tra lại các ô.')
    }
    throw new Error('Không thể kết nối. Hãy kiểm tra API.')
  }
  return data as T
}

function NavIcon({ name }: { name: Tab }) {
  return <svg className="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {name === 'plan' && <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>}
    {name === 'reviews' && <><path d="M4 5h16v11H9l-5 4V5Z" /><path d="M8 9h8M8 12h6" /></>}
    {name === 'profile' && <><circle cx="12" cy="8" r="3.5" /><path d="M5 20c.7-4 3-6 7-6s6.3 2 7 6" /></>}
  </svg>
}

function SceneIcon({ name }: { name: 'clock' | 'bowl' | 'return' | 'review' | 'profile' }) {
  return <svg viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {name === 'clock' && <><circle cx="24" cy="24" r="16" /><path d="M24 13v12l8 5" /><path d="M24 2v4M24 42v4M2 24h4M42 24h4" /></>}
    {name === 'bowl' && <><path d="M7 23h34c-1 12-7 18-17 18S8 35 7 23Z" /><path d="M13 41h22M15 17c-3-3-2-6 1-8M24 17c-3-3-2-6 1-8M33 17c-3-3-2-6 1-8" /></>}
    {name === 'return' && <><path d="M8 23 24 9l16 14M12 22v17h24V22M20 39V28h8v11" /><path d="M35 9h7v7" /></>}
    {name === 'review' && <><path d="M6 8h36v26H19L8 42V34H6V8Z" /><path d="m15 21 4-4 4 4 4-4 4 4 4-4" /></>}
    {name === 'profile' && <><circle cx="24" cy="17" r="8" /><path d="M8 41c1-9 6-14 16-14s15 5 16 14M37 7l2-3 2 3 3 2-3 2-2 3-2-3-3-2 3-2Z" /></>}
  </svg>
}

function FilterIcon({ name }: { name: 'pin' | 'flag' | 'clock' | 'search' }) {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {name === 'pin' && <><path d="M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 0 1 14 0Z" /><circle cx="12" cy="10" r="2.5" /></>}
    {name === 'flag' && <><path d="M5 21V4m0 1c3-2 5 2 8 0s5 0 6 1v11c-3-2-5-2-8 0s-4-2-6 0" /></>}
    {name === 'clock' && <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>}
    {name === 'search' && <><circle cx="10.5" cy="10.5" r="6.5" /><path d="m16 16 5 5" /></>}
  </svg>
}

function App() {
  const [tab, setTab] = useState<Tab>('plan')
  const [meta, setMeta] = useState<Meta | null>(null)
  const [apiError, setApiError] = useState('')
  const [nickname, setNickname] = useState(localStorage.getItem('lunch_name') || '')
  const [profile, setProfile] = useState<Profile | null>(null)
  const [budget, setBudget] = useState(50000)
  const [tastes, setTastes] = useState<string[]>([])
  const [dietary, setDietary] = useState<string[]>(['Không yêu cầu'])
  const [start, setStart] = useState('')
  const [returnTo, setReturnTo] = useState('')
  const [deadline, setDeadline] = useState(localTime())
  const [buffer, setBuffer] = useState(5)
  const [useBudget, setUseBudget] = useState(false)
  const [category, setCategory] = useState('all')
  const [config, setConfig] = useState<PlanConfig | null>(null)
  const [currentLocation, setCurrentLocation] = useState('')
  const [extraWait, setExtraWait] = useState(0)
  const [waitVenueId, setWaitVenueId] = useState('')
  const activeWaitVenueId = extraWait > 0 ? waitVenueId : ''
  const [chosenVenueId, setChosenVenueId] = useState('')
  const [refreshTick, setRefreshTick] = useState(0)
  const [plan, setPlan] = useState<Plan | null>(null)
  const [planError, setPlanError] = useState('')
  const [planning, setPlanning] = useState(false)
  const [selectedVenue, setSelectedVenue] = useState('')
  const [reviews, setReviews] = useState<Review[]>([])
  const [reviewError, setReviewError] = useState('')
  const [postError, setPostError] = useState('')
  const [reviewLoading, setReviewLoading] = useState(false)
  const [reviewRefresh, setReviewRefresh] = useState(0)
  const [reviewSort, setReviewSort] = useState<'relevant' | 'newest' | 'rating'>('newest')
  const [profileMessage, setProfileMessage] = useState('')
  const [posting, setPosting] = useState(false)
  const [dish, setDish] = useState('')
  const [paid, setPaid] = useState(0)
  const [visited, setVisited] = useState(TODAY)
  const [rating, setRating] = useState(4)
  const [good, setGood] = useState('')
  const [concern, setConcern] = useState('')

  useEffect(() => {
    request<Meta>('/api/meta').then(data => {
      setMeta(data); setStart(data.places[0]); setReturnTo(data.places[1]); setCurrentLocation(data.places[0]); setSelectedVenue(data.venues[0].id); setReviewLoading(true)
    }).catch(error => setApiError(String(error)))
  }, [])

  useEffect(() => {
    if (!nickname.trim()) return
    localStorage.setItem('lunch_name', nickname.trim())
    request<Profile>('/api/profiles/' + encodeURIComponent(nickname.trim()))
      .then(data => { setProfile(data); setBudget(data.budget); setTastes(data.tastes); setDietary(data.dietary) })
      .catch(() => setProfile(null))
  }, [nickname])

  useEffect(() => {
    if (!config || !currentLocation) return
    const controller = new AbortController()
    request<Plan>('/api/plans', { method: 'POST', body: JSON.stringify({ ...config, start: currentLocation, extra_wait: extraWait, wait_venue_id: activeWaitVenueId || null }), signal: controller.signal })
      .then(data => { setPlan(data); setWaitVenueId(current => current || data.options[0]?.venue.id || '') })
      .catch(error => { if (error.name !== 'AbortError') setPlanError(error.message) })
      .finally(() => { if (!controller.signal.aborted) setPlanning(false) })
    return () => controller.abort()
  }, [config, currentLocation, extraWait, activeWaitVenueId, chosenVenueId, refreshTick])

  useEffect(() => {
    if (!selectedVenue) return
    const controller = new AbortController()
    request<Review[]>('/api/reviews?venue_id=' + encodeURIComponent(selectedVenue) + '&reader=' + encodeURIComponent(profile?.name ?? ''), { signal: controller.signal })
      .then(data => { if (!controller.signal.aborted) setReviews(data.filter(review => review.venue_id === selectedVenue)) })
      .catch(() => { if (!controller.signal.aborted) setReviewError('Không tải được review của quán này. Hãy thử lại.') })
      .finally(() => { if (!controller.signal.aborted) setReviewLoading(false) })
    return () => controller.abort()
  }, [selectedVenue, profile?.name, reviewRefresh])

  const selected = useMemo(() => meta?.venues.find(v => v.id === selectedVenue), [meta, selectedVenue])
  const realReviews = useMemo(() => reviews.filter(review => !review.demo), [reviews])
  const averageRating = realReviews.length ? (realReviews.reduce((sum, review) => sum + review.rating, 0) / realReviews.length).toFixed(1).replace('.', ',') : null
  const paidRange = realReviews.length ? [Math.min(...realReviews.map(review => review.paid)), Math.max(...realReviews.map(review => review.paid))] : null
  const sortedReviews = useMemo(() => [...reviews].sort((a, b) => {
    if (reviewSort === 'relevant' && profile) return b.score - a.score || b.visited.localeCompare(a.visited) || b.id - a.id
    if (reviewSort === 'rating') return b.rating - a.rating || b.visited.localeCompare(a.visited) || b.id - a.id
    return b.visited.localeCompare(a.visited) || b.id - a.id
  }), [reviews, reviewSort, profile])
  const chosenOption = plan?.options.find(option => option.venue.id === chosenVenueId)
  const categoryChoices = useMemo(() => {
    const seen = new Set<string>()
    return (meta?.venues ?? []).filter(venue => {
      if (seen.has(venue.category)) return false
      seen.add(venue.category)
      return true
    })
  }, [meta])
  const visibleOptions = plan?.options.filter(option => category === 'all' || option.venue.category === category) ?? []
  const toggle = (value: string, values: string[], setter: (v: string[]) => void) =>
    setter(values.includes(value) ? values.filter(v => v !== value) : [...values, value])

  async function saveProfile(event: React.FormEvent) {
    event.preventDefault()
    setProfileMessage('')
    const name = nickname.trim()
    if (!Number.isInteger(budget) || budget < 1 || budget > 1000000) {
      setProfileMessage('Mức chi phải là số nguyên từ 1 đến 1.000.000đ.'); return
    }
    if (!name || tastes.length === 0 || dietary.length === 0 || (dietary.includes('Không yêu cầu') && dietary.length > 1)) {
      setProfileMessage('Nhập tên, ít nhất một khẩu vị và một yêu cầu ăn uống hợp lệ.'); return
    }
    try {
      const saved = await request<Profile>('/api/profiles/' + encodeURIComponent(name), {
        method: 'PUT', body: JSON.stringify({ name, budget, tastes, dietary })
      })
      setProfile(saved); setProfileMessage('Đã lưu nhu cầu. Review sẽ hiển thị điểm chung với người viết.')
    } catch (error) { setProfileMessage((error as Error).message) }
  }

  function invalidatePlan() {
    setWaitVenueId('')
    setChosenVenueId('')
    setConfig(null)
    setPlan(null)
    setPlanError('')
    setPlanning(false)
  }

  function calculate(event: React.FormEvent) {
    event.preventDefault()
    setCurrentLocation(start)
    setExtraWait(0)
    setWaitVenueId('')
    setChosenVenueId('')
    setPlan(null)
    setPlanError('')
    setPlanning(true)
    setConfig({ start, return_to: returnTo, deadline, buffer_minutes: buffer, budget: useBudget && profile ? profile.budget : null })
  }

  async function postReview(event: React.FormEvent) {
    event.preventDefault()
    if (!profile) { setPostError('Lưu nhu cầu trước khi đăng review.'); return }
    if (!dish.trim() || !Number.isInteger(paid) || paid < 1 || paid > 1000000 || !good.trim() || !concern.trim() || !visited || visited > new Date().toLocaleDateString('sv-SE')) {
      setPostError('Kiểm tra tên món, giá, ngày ghé, điểm hài lòng và điều cần lưu ý.'); return
    }
    setPosting(true); setPostError('')
    try {
      await request('/api/reviews', { method: 'POST', body: JSON.stringify({
        venue_id: selectedVenue, author: profile.name, dish, paid, visited, rating, good, concern
      }) })
      setDish(''); setPaid(0); setGood(''); setConcern('')
      setReviewLoading(true); setReviewRefresh(value => value + 1)
    } catch (error) { setPostError((error as Error).message) }
    finally { setPosting(false) }
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <button className="brand" onClick={() => setTab('plan')} aria-label="Về trang kế hoạch"><span className="brand-mark" aria-hidden="true">✳</span><span>trưa nay<span className="brand-period">.</span></span></button>
        <nav aria-label="Điều hướng">
          <button className={tab === 'plan' ? 'active' : ''} onClick={() => setTab('plan')}><NavIcon name="plan" /> <span>Chọn quán</span></button>
          <button className={tab === 'reviews' ? 'active' : ''} onClick={() => setTab('reviews')}><NavIcon name="reviews" /> <span>Review</span></button>
          <button className={tab === 'profile' ? 'active' : ''} onClick={() => setTab('profile')}><NavIcon name="profile" /> <span>Nhu cầu</span></button>
        </nav>
        <span className="topbar-note">Dành cho giờ nghỉ trưa ở HUST</span>
      </header>

      <main>
        {tab === 'plan' && <section className="intro">
          <div className="intro-copy">
            <p className="intro-context">Bữa trưa quanh HUST</p>
            <h1>Trưa nay ăn gì<br />cho kịp giờ?</h1>
            <p>Nhập giờ cần quay lại. Xem ngay quán nào đủ thời gian đi, chờ, ăn và về.</p>
            <button className="hero-button" onClick={() => document.getElementById('plan-form')?.scrollIntoView({ behavior: 'smooth', block: 'start' })}>Bắt đầu chọn quán <span aria-hidden="true">↗</span></button>
          </div>
          <div className="hero-visual" aria-label={'Giờ cần quay lại đang chọn: ' + deadline.slice(11)}>
            <div className="hero-orbit" aria-hidden="true" />
            <FoodArt id="a" className="hero-food" />
            <FoodArt id="c" className="hero-snack" />
            <div className="hero-note">Đi bộ · Ăn ngon · Về kịp</div>
            <div className="hero-clock"><span>Về lớp trước</span><strong>{deadline.slice(11)}</strong></div>
          </div>
        </section>}

        {tab === 'plan' && <div className="journey" aria-label="Ba bước chọn bữa trưa">
          <div className="journey-item"><span className="journey-icon"><SceneIcon name="clock" /></span><span><b>Chọn giờ</b><small>Đặt mốc về lớp</small></span></div>
          <div className="journey-item"><span className="journey-icon"><SceneIcon name="bowl" /></span><span><b>Ăn trưa</b><small>Tính cả đi, chờ và ăn</small></span></div>
          <div className="journey-item"><span className="journey-icon"><SceneIcon name="return" /></span><span><b>Về kịp</b><small>Chừa thêm thời gian đệm</small></span></div>
        </div>}

        {apiError && <div className="alert error">Không kết nối được API: {apiError}. Xem hướng dẫn chạy backend trong README.</div>}

        {tab === 'plan' && <div className="content-grid plan-grid">
          <section className="filter-panel" id="plan-form">
            <div className="filter-panel-head">
              <div><h2>Chọn quán hợp giờ của bạn</h2><p>Chọn món, vị trí và giờ cần quay lại. Mình sẽ tính cả đường về.</p></div>
              <span className="filter-panel-mark"><SceneIcon name="bowl" /></span>
            </div>
            <div className="meal-filter" role="group" aria-label="Lọc theo loại món">
              <button type="button" className={'meal-pill ' + (category === 'all' ? 'active' : '')} aria-pressed={category === 'all'} onClick={() => setCategory('all')}><span className="meal-pill-icon"><SceneIcon name="bowl" /></span>Tất cả</button>
              {categoryChoices.map(venue => <button type="button" className={'meal-pill ' + (category === venue.category ? 'active' : '')} aria-pressed={category === venue.category} key={venue.category} onClick={() => setCategory(venue.category)}><FoodArt id={venue.id} className="meal-pill-art" />{venue.category}</button>)}
            </div>
            <form onSubmit={calculate} className="filter-form">
              <div className="search-bar">
                <label className="search-field"><span className="search-label"><FilterIcon name="pin" />Bạn đang ở đâu?</span><select value={start} onChange={e => { setStart(e.target.value); invalidatePlan() }} required>{meta?.locations.map(place => <option key={place}>{place}</option>)}</select></label>
                <label className="search-field"><span className="search-label"><FilterIcon name="flag" />Quay lại đâu?</span><select value={returnTo} onChange={e => { setReturnTo(e.target.value); invalidatePlan() }} required>{meta?.places.map(place => <option key={place}>{place}</option>)}</select></label>
                <label className="search-field"><span className="search-label"><FilterIcon name="clock" />Cần có mặt lúc</span><input type="datetime-local" value={deadline} onChange={e => { setDeadline(e.target.value); invalidatePlan() }} required /></label>
                <button className="search-submit" type="submit" disabled={!meta}><FilterIcon name="search" /><span>Xem quán về kịp</span></button>
              </div>
              <div className="filter-options">
                <label className="buffer-field">Thời gian đệm <span className="buffer-input"><input type="number" min="0" max="60" value={buffer} onChange={e => { setBuffer(Number(e.target.value)); invalidatePlan() }} required /> phút</span></label>
                <label className="budget-option"><input type="checkbox" checked={useBudget} disabled={!profile} onChange={e => { setUseBudget(e.target.checked); invalidatePlan() }} /><span>Trong mức chi đã lưu{!profile && <small> · Lưu nhu cầu để bật</small>}</span></label>
                <span className="filter-hint">Giờ về đã gồm thời gian đi, chờ, ăn, quay lại và đệm.</span>
              </div>
            </form>
          </section>

          <section className="results">
            <div className="section-heading"><span className="step"><SceneIcon name="bowl" /></span><div><h2>Quán nào còn kịp?</h2><p>Xếp giờ về sớm nhất trước · Giá và thời gian ước tính.</p></div>{plan && <span className="result-count">{visibleOptions.length} quán phù hợp</span>}</div>
            {!config && <div className="empty-state"><span className="empty-symbol" aria-hidden="true"><SceneIcon name="bowl" /></span><h3>Chọn giờ để xem quán</h3><p>Mình sẽ hiện quán đủ thời gian ăn rồi quay về lớp.</p></div>}
            {config && <div className="adjust-panel">
              <div className="adjust-title"><strong>Quán đông hơn dự kiến?</strong><span>Thay đổi bên dưới để tính lại ngay</span></div>
              <div className="adjust-fields">
                <label>Đang ở đâu?<select value={currentLocation} onChange={e => { setCurrentLocation(e.target.value); setPlan(null); setPlanError(''); setPlanning(true) }}>{meta?.locations.map(place => <option key={place}>{place}</option>)}</select></label>
                <label>Quán chờ lâu hơn<select value={waitVenueId} onChange={e => { setWaitVenueId(e.target.value); setPlan(null); setPlanError(''); setPlanning(true) }}><option value="">Chọn quán</option>{meta?.venues.map(venue => <option key={venue.id} value={venue.id}>{venue.name}</option>)}</select></label>
                <label>Chờ thêm tại quán này (phút)<input type="number" min="0" max="180" value={extraWait} onChange={e => { setExtraWait(Math.max(0, Number(e.target.value))); setPlan(null); setPlanError(''); setPlanning(true) }} /></label>
              </div>
            </div>}
            {planning && <div className="empty-state compact"><h3>Đang tính lại phương án…</h3></div>}
            {planError && <div className="alert error">{planError}</div>}
            {plan && chosenVenueId && <div className={'selection-note ' + (chosenOption ? 'success' : 'error')}>{chosenOption ? <>Đã tính lại từ <b>{currentLocation}</b> lúc {clock(plan.calculated_at)}. Quán đã chọn: <b>{chosenOption.venue.name}</b>, về dự kiến <b>{clock(chosenOption.arrival)}</b>.</> : <>Quán vừa chọn không còn về kịp từ <b>{currentLocation}</b> lúc {clock(plan.calculated_at)}. Hãy chọn phương án khác.</>}</div>}
            {plan && visibleOptions.length === 0 && <div className="empty-state compact"><h3>Không có quán {category === 'all' ? '' : category + ' '}về kịp</h3><p>Không có phương án phù hợp trước {clock(plan.deadline)} sau khi tính cả đường về và {config?.buffer_minutes ?? 0} phút đệm. Hãy đổi giờ, vị trí hoặc mức chi.</p>{category !== 'all' && <button className="empty-reset" onClick={() => setCategory('all')}>Xem tất cả món</button>}</div>}
            {plan && visibleOptions.length > 0 && <>
              <p className="calculated">Tính lúc {clock(plan.calculated_at)} / Cần có mặt chậm nhất lúc {clock(plan.deadline)}</p>
              <div className="venue-list">{visibleOptions.map((option, index) => <article className={'venue-card ' + (index === 0 ? 'featured ' : '') + (chosenVenueId === option.venue.id ? 'chosen' : '')} key={option.venue.id}>
                <div className="venue-top"><span className={'pill ' + (index === 0 ? 'pill-primary' : '')}>{chosenVenueId === option.venue.id ? 'Đã chọn' : index === 0 ? 'Nên đi trước' : 'Phương án dự phòng ' + index}</span><span className="price">{money(option.venue.price)}</span></div>
                <div className="venue-main"><FoodArt id={option.venue.id} /><div className="venue-identity"><h3>{option.venue.name}</h3><p>{option.venue.dish} / {option.venue.tag}</p></div><div className="arrival"><small>Về lúc (đã gồm đệm)</small><strong>{clock(option.arrival)}</strong></div></div>
                <div className="time-track" aria-hidden="true"><span style={{ flex: Math.max(option.travel, 1) }} /><span style={{ flex: Math.max(option.wait, 1) }} /><span style={{ flex: Math.max(option.eat, 1) }} /><span style={{ flex: Math.max(option.back, 1) }} /><span style={{ flex: Math.max(option.buffer, 1) }} /></div><div className="timeline"><span>Đi <b>{option.travel}′</b></span><span>Chờ <b>{option.wait}′</b></span><span>Ăn <b>{option.eat}′</b></span><span>Về <b>{option.back}′</b></span><span>Đệm <b>{option.buffer}′</b></span><span>Tổng <b>{option.total}′</b></span></div>
                <div className="venue-actions"><button className="backup-button" onClick={() => { setChosenVenueId(option.venue.id); setPlan(null); setPlanError(''); setPlanning(true); setRefreshTick(value => value + 1) }}>{chosenVenueId === option.venue.id ? 'Tính lại giờ về' : index === 0 ? 'Chọn quán này' : 'Chuyển sang quán này'}</button><button className="text-button" onClick={() => { setSelectedVenue(option.venue.id); setTab('reviews') }}>Đọc review của quán</button></div>
              </article>)}</div>
            </>}
          </section>
        </div>}

        {tab === 'profile' && <div className="profile-layout"><section className="single-panel panel">
          <span className="section-art profile-art"><SceneIcon name="profile" /></span>
          <span className="eyebrow">Nhu cầu ăn uống</span><h2>Nhu cầu của bạn</h2><p>Lưu khẩu vị và mức chi để biết review nào có điểm chung thực sự với bạn.</p>
          <form onSubmit={saveProfile} className="stack">
            <label>Tên dùng trong bản MVP<input value={nickname} onChange={e => { setNickname(e.target.value); if (!e.target.value.trim()) setProfile(null) }} maxLength={60} placeholder="Ví dụ: Minh Xuân" required /></label>
            <label>Mức chi tối đa (VND)<input type="number" min="1" max="1000000" step="1" value={budget} onChange={e => setBudget(Number(e.target.value))} required /></label>
            <fieldset><legend>Khẩu vị / cách ăn</legend><div className="chips">{TASTES.map(taste => <button type="button" className={tastes.includes(taste) ? 'chip selected' : 'chip'} key={taste} onClick={() => toggle(taste, tastes, setTastes)}>{taste}</button>)}</div></fieldset>
            <fieldset><legend>Yêu cầu ăn uống</legend><div className="chips">{DIETARY.map(item => <button type="button" className={dietary.includes(item) ? 'chip selected' : 'chip'} key={item} onClick={() => toggle(item, dietary, setDietary)}>{item}</button>)}</div></fieldset>
            <button type="submit" className="primary-button">Lưu nhu cầu</button>
            {profileMessage && <div className={'alert ' + (profileMessage.startsWith('Đã') ? 'success' : 'error')}>{profileMessage}</div>}
          </form>
        </section><aside className="profile-aside"><div className="aside-sticker">Gu ăn của bạn</div><div className="aside-plate"><FoodArt id="d" /></div><h3>Lưu một lần, chọn quán dễ hơn.</h3><p>Khẩu vị và mức chi giúp bạn nhìn ra review có điểm chung với mình.</p><div className="aside-chips"><span>Khẩu vị</span><span>Mức chi</span><span>Yêu cầu ăn uống</span></div></aside></div>}

        {tab === 'reviews' && <div className="review-page">
          <div className="review-page-heading">
            <div><span className="eyebrow">Từ người đã ăn</span><h1>Review quán ăn</h1><p>Chọn quán, xem món đã ăn, số tiền thực trả và điều người đi trước nhận xét.</p></div>
            <label className="review-venue-picker">Quán bạn muốn xem<select value={selectedVenue} onChange={e => { setSelectedVenue(e.target.value); setReviews([]); setReviewError(''); setPostError(''); setReviewLoading(true) }}>{meta?.venues.map(venue => <option key={venue.id} value={venue.id}>{venue.name}</option>)}</select></label>
          </div>
          {selected && <section className="review-venue-hero" aria-label={'Thông tin ' + selected.name}>
            <div className="review-venue-art"><FoodArt id={selected.id} /></div>
            <div className="review-venue-copy"><span className="review-venue-tag">{selected.category}</span><h2>{selected.name}</h2><p>Món gợi ý: <strong>{selected.dish}</strong></p><div className="review-venue-facts"><span>Giá tham khảo <b>{money(selected.price)}</b></span><span>Chờ ước tính <b>{selected.wait} phút</b></span></div></div>
            <div className="review-score-panel">
              {reviewLoading ? <span className="review-score-note">Đang tải review…</span> : averageRating ? <><div className="review-score-number"><strong>{averageRating}</strong><span>/ 5</span></div><div className="review-stars" aria-label={'Điểm trung bình ' + averageRating + ' trên 5'}>★★★★★</div><span className="review-score-note">{realReviews.length} đánh giá thực</span></> : <><strong className="review-score-empty">Chưa có điểm</strong><span className="review-score-note">Chưa có đánh giá thực</span></>}
            </div>
          </section>}
          <div className="review-layout">
            <section className="review-list-panel">
              <div className="review-list-head"><div><span className="eyebrow">Từ các bài review</span><h2>Người đi trước nói gì?</h2><p>{reviewLoading ? 'Đang tải…' : reviews.length + ' review đang hiển thị'}{paidRange ? ' · Chi thực trả ' + money(paidRange[0]) + (paidRange[1] !== paidRange[0] ? '–' + money(paidRange[1]) : '') : ''}</p></div></div>
              {!profile && <div className="review-profile-note">Lưu nhu cầu để xem review nào có điểm chung về khẩu vị và mức chi. <button type="button" onClick={() => setTab('profile')}>Lưu nhu cầu</button></div>}
              {reviews.length > 1 && !reviewLoading && <div className="review-sort" role="group" aria-label="Sắp xếp review"><span>Sắp xếp:</span>{profile && <button type="button" className={reviewSort === 'relevant' ? 'active' : ''} aria-pressed={reviewSort === 'relevant'} onClick={() => setReviewSort('relevant')}>Gần nhu cầu</button>}<button type="button" className={reviewSort === 'newest' || (reviewSort === 'relevant' && !profile) ? 'active' : ''} aria-pressed={reviewSort === 'newest'} onClick={() => setReviewSort('newest')}>Mới nhất</button><button type="button" className={reviewSort === 'rating' ? 'active' : ''} aria-pressed={reviewSort === 'rating'} onClick={() => setReviewSort('rating')}>Điểm cao</button></div>}
              {reviewLoading && <div className="review-message" role="status"><h3>Đang tải review của {selected?.name}…</h3></div>}
              {reviewError && !reviewLoading && <div className="review-message review-message-error" role="alert"><h3>{reviewError}</h3><button type="button" className="outline-button" onClick={() => { setReviewError(''); setReviewLoading(true); setReviewRefresh(value => value + 1) }}>Thử lại</button></div>}
              {!reviewLoading && !reviewError && reviews.length === 0 && <div className="review-message"><h3>Chưa có review cho {selected?.name}</h3><p>Hãy chia sẻ trải nghiệm đầu tiên về món đã ăn, giá thực trả và điểm cần lưu ý.</p></div>}
              {!reviewLoading && !reviewError && sortedReviews.map(review => <article className="review-entry" key={review.id}>
                <div className="review-entry-top"><div><span className="review-avatar" aria-hidden="true">{review.author.slice(0, 1).toUpperCase()}</span><span className="review-author"><strong>{review.author}</strong><small>Ghé ngày {new Date(review.visited + 'T12:00:00').toLocaleDateString('vi-VN')}</small></span></div><div className="review-rating"><span aria-label={review.rating + ' trên 5 sao'}>{'★'.repeat(review.rating)}{'☆'.repeat(5 - review.rating)}</span><b>{review.rating}/5</b></div></div>
                <div className="review-meal"><div><small>Món đã ăn</small><strong>{review.dish}</strong></div><div><small>Đã trả</small><strong>{money(review.paid)}</strong></div></div>
                <div className="review-entry-body"><div><span className="review-point-label good">Điểm thích</span><p>{review.good}</p></div><div><span className="review-point-label concern">Cần lưu ý</span><p>{review.concern}</p></div></div>
                <div className="review-entry-foot">{profile && review.shared.length > 0 && <span className="review-match">Có điểm chung: {review.shared.join(' · ')}</span>}{review.demo ? <span className="review-demo">Review minh họa</span> : <span className="review-real">Trải nghiệm người dùng</span>}</div>
              </article>)}
            </section>
            <aside className="review-write-panel">
              <div className="review-write-head"><span className="review-write-icon"><SceneIcon name="review" /></span><span className="eyebrow">Góp một trải nghiệm</span><h2>Ăn rồi, kể lại nhé!</h2><p>Chia sẻ món, số tiền thực trả và điều bạn muốn người sau biết.</p></div>
              {!profile ? <div className="review-write-locked"><p>Lưu nhu cầu trước để viết review. Bạn vẫn có thể đọc tất cả review ở bên trái.</p><button className="outline-button" onClick={() => setTab('profile')}>Lưu nhu cầu để viết</button></div> : <form className="stack" onSubmit={postReview}>
                <p className="review-form-venue">Đang review <strong>{selected?.name}</strong></p>
                <label>Món đã ăn<input value={dish} onChange={e => setDish(e.target.value)} placeholder="Ví dụ: cơm gà" required /></label>
                <div className="two-col"><label>Đã trả (VND)<input type="number" min="1" max="1000000" step="1" value={paid || ''} onChange={e => setPaid(Number(e.target.value))} placeholder="35000" required /></label><label>Ngày ghé<input type="date" value={visited} max={TODAY} onChange={e => setVisited(e.target.value)} required /></label></div>
                <label>Mức hài lòng <strong>{rating}/5</strong><input type="range" min="1" max="5" value={rating} onChange={e => setRating(Number(e.target.value))} /></label>
                <label>Điểm thích<textarea value={good} onChange={e => setGood(e.target.value)} rows={3} placeholder="Món ăn, giá hoặc trải nghiệm nào khiến bạn hài lòng?" required /></label>
                <label>Điều cần lưu ý<textarea value={concern} onChange={e => setConcern(e.target.value)} rows={3} placeholder="Người đi sau nên biết điều gì?" required /></label>
                <button className="primary-button" type="submit" disabled={posting}>{posting ? 'Đang đăng…' : 'Đăng review cho ' + selected?.name}</button>
                {postError && <div className="alert error">{postError}</div>}
              </form>}
            </aside>
          </div>
        </div>}
      </main>
      <footer><span>trưa nay. / Team A</span></footer>
    </div>
  )
}

export default App







