import { useState } from 'react'

export default function App() {
  const [ticker, setTicker] = useState('')
  const [submitted, setSubmitted] = useState('')

  const handleChange = (e) => {
    setTicker(e.target.value.toUpperCase())
  }

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && ticker.trim() !== '') {
      setSubmitted(ticker.trim())
    }
  }

  return (
    <div className="app">
      <h1 className="greeting">Bonjour</h1>
      <div className="search-wrapper">
        <div className="search-box">
          <input
            type="text"
            className="search-input"
            placeholder="Entrez un ticker (ex : AAPL, RIO, EOG)"
            aria-label="Rechercher un ticker"
            value={ticker}
            onChange={handleChange}
            onKeyDown={handleKeyDown}
            autoFocus
          />
        </div>
        {submitted && (
          <p className="hint" key={submitted}>
            Analyse de {submitted} à venir prochainement
          </p>
        )}
      </div>
    </div>
  )
}
