import fs from 'node:fs'
import wabtInit from 'wabt'

const DEFAULT_CHANNEL = '120363418108764229@newsletter'

const WAT = fs.readFileSync(new URL('./cs.wat', import.meta.url), 'utf8')
const wabt = await wabtInit()
const { instance } = await WebAssembly.instantiate(wabt.parseWat('cs.wat', WAT).toBinary({}).buffer)
const asm = instance.exports

const num = s => {
    const b = new TextEncoder().encode(s || '')
    if (b.length > 15) return 0
    new Uint8Array(asm.mem.buffer).set(b)
    return Number(asm.num(b.length))
}

const timeAgo = ts => {
    if (!ts) return '-'
    const sec = Math.max(0, Math.floor(Date.now() / 1000 - ts))
    return `${asm.val(sec)}${{ 1: 's', 60: 'm', 3600: 'j', 86400: 'h' }[asm.unit(sec)]} lalu`
}

const split = t => t?.trim().split(/\s+/).filter(Boolean) || []

const flags = (text, keys) => {
    const args = split(text)
    const opts = { count: 20 }
    for (let i = 0; i < args.length; i++) {
        const key = args[i].slice(2)
        if (args[i].startsWith('--') && keys.includes(key)) {
            const v = num(args[++i])
            if (v) opts[key] = v
        } else if (keys.includes('since') && num(args[i])) {
            opts.since = num(args[i])
        }
    }
    return opts
}

let handler = async (m, { conn, text, command, usedPrefix: p }) => {
    const cmd = (command || '').toLowerCase()
    try {
        if (cmd === 'cs' || cmd === 'channelstatus') {
            if (!text) return m.reply(`📌 *Channel Status Manager*\n\n• \`${p}cs <teks>\`\n• Reply gambar/video/audio + \`${p}cs <caption>\`\n• \`${p}cscheck\`\n• \`${p}cslist\`\n• \`${p}csu\`\n• \`${p}csq <pertanyaan>\`\n• \`${p}csreact <id> <emoji|off>\`\n• \`${p}csrevoke <id>\``)

            try {
                const check = await conn.newsletterCanPostStatus(DEFAULT_CHANNEL)
                if (!check?.canPost) return m.reply(`❌ *Saluran gak punya izin Channel Status*\n\n📋 ${JSON.stringify(check?.capabilities || {}, null, 2)}`)
            } catch (e) {
                console.error('[CS] cek izin:', e)
            }

            const q = m.quoted || m
            const msg = q?.message
            let payload = { text }
            let type = 'text'
            if (msg?.imageMessage) {
                payload = { image: await q.download(), caption: text }
                type = 'image'
            } else if (msg?.videoMessage) {
                payload = { video: await q.download(), caption: text }
                type = msg.videoMessage.gifPlayback ? 'gif' : 'video'
            } else if (msg?.audioMessage) {
                payload = { audio: await q.download() }
                type = 'audio'
            }

            const posted = await conn.sendNewsletterStatus(DEFAULT_CHANNEL, payload)
            const id = posted?.newsletterStatusServerId
            return m.reply(
                `✅ *Channel Status Terkirim!*\n\n📝 Tipe: ${type}\n🆔 Server ID: ${id || 'pending'}\n📅 Waktu: ${new Date().toLocaleString('id-ID')}\n⏰ Expired: 24 jam\n\n` +
                (id ? `💡 Simpan ID ini buat react/revoke:\n\`${id}\`` : `⚠️ Server ID belum ke-detect, coba \`${p}cslist\` nanti.`)
            )
        }

        if (cmd === 'cscheck') {
            const check = await conn.newsletterCanPostStatus(DEFAULT_CHANNEL)
            const caps = Object.entries(check?.capabilities || {}).map(([k, v]) => `• ${k}: ${v ? '✅' : '❌'}`).join('\n')
            return m.reply(`🔍 *Channel Status Permission*\n\n📡 \`${DEFAULT_CHANNEL}\`\n✅ Can Post: ${check?.canPost ? 'Ya' : 'Tidak'}\n🎵 Can Post Music: ${check?.canPostMusic ? 'Ya' : 'Tidak'}\n\n${caps}`)
        }

        if (cmd === 'cslist') {
            const res = await conn.getNewsletterStatuses(DEFAULT_CHANNEL, flags(text, ['before', 'after', 'count']))
            const list = res?.statuses || []
            if (!list.length) return m.reply('📭 Belum ada status di saluran ini.')
            const body = list.map(s => [
                `🆔 *ID:* \`${s.serverId}\``,
                `📝 *Type:* ${s.type || 'unknown'}`,
                `👁️ *Views:* ${s.viewsCount || 0}`,
                `💬 *Responses:* ${s.responsesCount || 0}`,
                s.adminProfile?.name && `👤 *Admin:* ${s.adminProfile.name}`,
                s.reactionCounts?.length && `😀 *Reactions:* ${s.reactionCounts.map(r => `${r.code} × ${r.count}`).join(', ')}`,
                s.timestamp && `🕐 *Waktu:* ${timeAgo(s.timestamp)}`
            ].filter(Boolean).join('\n')).join('\n━━━━━━━━━━━━━━━━━━\n')
            return m.reply(`📊 *Channel Status List*\n📡 \`${DEFAULT_CHANNEL}\`\n📊 Total: ${list.length}\n\n${body}\n\n💡 \`${p}cslist --before <id>\` | \`--after <id>\` | \`--count <n>\``)
        }

        if (cmd === 'csreact') {
            const [raw, emoji] = split(text)
            const id = num(raw)
            if (!id) return m.reply(`📌 \`${p}csreact <id> <emoji|off>\`\nContoh: \`${p}csreact 175 🔥\``)
            const reaction = !emoji || emoji === 'off' || emoji === '0' ? undefined : emoji
            await conn.sendNewsletterStatusReaction(DEFAULT_CHANNEL, id, reaction)
            return m.reply(reaction ? `✅ Reaction *${reaction}* terkirim ke status #${id}` : `✅ Reaction dihapus dari status #${id}`)
        }

        if (cmd === 'csrevoke') {
            const id = num(text?.trim())
            if (!id) return m.reply(`📌 \`${p}csrevoke <id>\`\nContoh: \`${p}csrevoke 175\``)
            await conn.revokeNewsletterStatus(DEFAULT_CHANNEL, id)
            return m.reply(`✅ Status #${id} berhasil dihapus.`)
        }

        if (cmd === 'csu' || cmd === 'csupdates') {
            const opts = flags(text, ['since', 'count'])
            opts.since ||= Math.floor(Date.now() / 1000) - 86400
            const updates = await conn.getNewsletterStatusUpdates(DEFAULT_CHANNEL, opts)
            const body = updates?.length ? updates.map(u => `• \`${u.serverId || '-'}\` — ${u.type || '-'}`).join('\n') : '_Gak ada update._'
            return m.reply(`📡 *Channel Status Updates*\n\n📅 Since: ${new Date(opts.since * 1000).toLocaleString('id-ID')}\n📊 Total: ${updates?.length || 0}\n\n${body}`)
        }

        if (cmd === 'csq' || cmd === 'csquestion') {
            const q = m.quoted || m
            if (!q?.message?.imageMessage) return m.reply(`📌 *Question Status*\n\nReply gambar + \`${p}csq <pertanyaan>\``)
            const question = text || 'Tanya apa saja'
            const posted = await conn.sendNewsletterStatus(DEFAULT_CHANNEL, { image: await q.download(), caption: text || '', question: { text: question } })
            return m.reply(`✅ *Question Status Terkirim!*\n\n🆔 Server ID: \`${posted?.newsletterStatusServerId || 'pending'}\`\n❓ Question: ${question}\n\n_Follower bisa jawab langsung dari status._`)
        }
    } catch (e) {
        console.error('[CS]', e)
        return m.reply(`❌ ${e?.message || e}`)
    }
}

handler.help = ['cs <teks>', 'cs (reply media)', 'cscheck', 'cslist [--before|--after|--count]', 'csreact <id> <emoji>', 'csrevoke <id>', 'csu [--since <ts>]', 'csq (reply gambar)']
handler.tags = ['tools', 'channel']
handler.command = /^(cs|channelstatus|cscheck|cslist|csreact|csrevoke|csu|csupdates|csq|csquestion)$/i
handler.owner = true
handler.limit = true

export default handler
