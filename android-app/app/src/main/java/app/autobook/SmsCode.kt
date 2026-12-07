package app.autobook

import org.json.JSONObject

/**
 * BoostApp's sign-in code, read from the one SMS the person allows on
 * Android's "Allow Auto-Book to read this message?" prompt (SMS User Consent,
 * Google Play services). No READ_SMS permission: the app never sees any other
 * message, and the code only goes into BoostApp's own code box on this phone.
 * Nothing is stored or sent anywhere.
 */
object SmsCode {
    /**
     * The code: the first 4–8 digit run that stands alone, so not part of a
     * phone number or a date (053-1234567, 12.12.2026). If there is none, the
     * first 4–8 digit run that isn't inside a longer number.
     */
    fun extract(message: String?): String? {
        if (message.isNullOrBlank()) return null
        return Regex("(?<![\\d+\\-./:])\\d{4,8}(?!\\d|[\\-./:]\\d)").find(message)?.value
            ?: Regex("(?<![\\d+])\\d{4,8}(?!\\d)").find(message)?.value
    }

    /**
     * Fills the code into BoostApp's sign-in page. Handles both shapes a code
     * step usually has: one box per digit, or a single code field. Sets the
     * value the way typing does (native setter + input/change/keyup), so the
     * page's own scripts see it. Returns "boxes", "field" or "none".
     */
    fun fillJs(code: String): String = """
        (function(code){
          function vis(e){ var r=e.getBoundingClientRect(), s=getComputedStyle(e);
            return r.width>0 && r.height>0 && s.visibility!=='hidden' && s.display!=='none' && !e.disabled && !e.readOnly; }
          function txt(e){ return [e.name,e.id,e.placeholder,e.getAttribute('aria-label'),e.getAttribute('autocomplete'),
            (typeof e.className==='string'?e.className:'')].join(' '); }
          var setter=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set;
          function put(e,v){ e.focus(); setter.call(e,v);
            e.dispatchEvent(new Event('input',{bubbles:true}));
            e.dispatchEvent(new Event('change',{bubbles:true}));
            e.dispatchEvent(new KeyboardEvent('keyup',{bubbles:true,key:v.slice(-1)})); }
          var ins=[].slice.call(document.querySelectorAll('input')).filter(function(e){
            return /^(text|tel|number|password|)$/i.test(e.getAttribute('type')||'') && vis(e); });
          var CODE=/one-time-code|otp|code|verif|pin|sms|קוד|אימות/i, PHONE=/phone|mobile|\btel\b|טלפון|נייד/i;
          var boxes=ins.filter(function(e){ return e.maxLength===1; });
          if(boxes.length>=4){ for(var i=0;i<code.length && i<boxes.length;i++) put(boxes[i],code[i]); return 'boxes'; }
          var f=ins.filter(function(e){ return CODE.test(txt(e)); })[0];
          if(!f){ var rest=ins.filter(function(e){ return !PHONE.test(txt(e)) && e.type!=='password'; }); if(rest.length===1) f=rest[0]; }
          if(!f) return 'none';
          put(f,code); return 'field';
        })(${JSONObject.quote(code)})
    """.trimIndent()

    /** "Copied" note in the app's language, for when no code box was found. */
    fun copiedNote(template: String?, code: String): String =
        (template?.takeIf { it.contains("{code}") } ?: "Code {code} copied. Paste it into BoostApp's code box.")
            .replace("{code}", code)
}
