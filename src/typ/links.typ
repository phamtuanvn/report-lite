// Link khi gửi ra ngoài: bỏ cả chỗ bấm được lẫn địa chỉ in thành chữ
#let la-noi-bo(url, noibo) = { let u = lower(url).trim(); u.starts-with("file:") or u.starts-with("\\\\") or noibo.any(m => m != "" and u.contains(lower(m))) }
// thay: chữ in thay cho địa chỉ. tran: true thì bỏ mọi link ra trang web, chỉ giữ chữ (2 PDF nộp ISSCC)
#let kieu-link(ngoai, noibo, thay, it, tran: false, mau: none) = {
  if type(it.dest) != str { return it }
  if ngoai and la-noi-bo(it.dest, noibo) { return if it.body.has("text") and la-noi-bo(it.body.text, noibo) { thay } else { it.body } }
  if tran { it.body } else if mau != none { text(fill: mau, it) } else { it }
}

// Chỉ ở trang xem trước: hình và tên chưa có thì vẽ khung đỏ thay vì dừng cả bài, kèm link ẩn cho thieuTrongBai ở explain.js đọc.
#import "figures.typ": co-hinh
#let do-thieu = rgb("#c01c28")
#let nhac-thieu(it) = box(fill: rgb("#fdeaea"), outset: (y: 2pt), link("rl-nhac:" + str(it.target), text(fill: do-thieu, "@" + str(it.target))))
#let hinh-thieu(file) = link("rl-hinh:" + file, block(width: 100%, height: 28mm, stroke: 1pt + do-thieu, fill: rgb("#fdeaea"), align(center + horizon, text(fill: do-thieu, file))))
#let thieu-hinh(file) = co-hinh != none and file not in co-hinh
#let boxed(body) = box(stroke: .5pt, inset: (x: .35em), outset: (y: .3em), $display(body)$) // \boxed của LaTeX. Đặt ở đây vì hộp công thức và phần thử ô bảng cũng gọi
