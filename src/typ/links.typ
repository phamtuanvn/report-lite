// Link khi gửi ra ngoài: bỏ cả chỗ bấm được lẫn địa chỉ in thành chữ
#let la-noi-bo(url, noibo) = { let u = lower(url).trim(); u.starts-with("file:") or u.starts-with("\\\\") or noibo.any(m => m != "" and u.contains(lower(m))) }
// thay: chữ in thay cho địa chỉ. tran: true thì bỏ mọi link ra trang web, chỉ giữ chữ (2 PDF nộp ISSCC)
#let kieu-link(ngoai, noibo, thay, it, tran: false, mau: none) = {
  if type(it.dest) != str { return it }
  if ngoai and la-noi-bo(it.dest, noibo) { return if it.body.has("text") and la-noi-bo(it.body.text, noibo) { thay } else { it.body } }
  if tran { it.body } else if mau != none { text(fill: mau, it) } else { it }
}
