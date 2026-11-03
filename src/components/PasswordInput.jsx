import { useState } from 'react'
/**Πεδίο κωδικού με "ματάκι" για εμφάνιση/απόκρυψη του κωδικού */
export default function PasswordInput(props) {
    const [show, setShow] = useState(false)
    return (
        <div className="password-field">
            <input {...props} type={show ? 'text' : 'password'} />
            <button 
                type="button" 
                className="eye" 
                onClick={() => setShow(!show)} 
                aria-label={show ? 'Απόκρυψη κωδικού' : 'Εμφάνιση κωδικού'}
                aria-pressed={show}
            >
                {show ? '🙈' : '👁️'}
            </button>
        </div>
    )
}