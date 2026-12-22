// Positions are one-based UTF-16 boundaries. Each alternative owns its
// continuation and capture snapshot. Only nested assertions recurse.
export const regexpMatcherRuntime = `class ts_runtime_DirectionalMatch {
    __New(pattern, input) {
        this.Pattern := pattern
        this.Text := input
        this.Size := StrLen(input)
        this.Names := pattern.Matcher[2]
        this.Count := this.Names.Length - 1
    }

    Find(start) {
        position := Integer(start)
        while position <= this.Size + 1 {
            captures := Map()
            finish := this.Run(this.Pattern.Matcher[1], position, 1, &captures)
            if finish {
                captures[0] := [position, finish - position]
                this.Captures := captures
                return position
            }
            if this.Pattern.Sticky
                break
            position += this.UnitWidth(position, 1)
        }
        return 0
    }

    Pos(index) => this.Captures.Has(index) ? this.Captures[index][1] : 0
    Len(index := 0) => this.Captures.Has(index) ? this.Captures[index][2] : 0
    Name(index) => this.Names[index + 1]
    Unit(index) => NumGet(StrPtr(this.Text), (index - 1) * 2, "UShort")

    UnitWidth(position, direction) {
        first := direction == 1 ? position : position - 2
        if !this.Pattern.Unicode || first < 1 || first >= this.Size
            return 1
        return (this.Unit(first) >> 10 == 54 && this.Unit(first + 1) >> 10 == 55) ? 2 : 1
    }

    SameCapture(first, second, size) {
        if !size
            return true
        if !this.Pattern.IgnoreCase
            return !DllCall("msvcrt\\memcmp", "Ptr", StrPtr(this.Text) + (first - 1) * 2,
                "Ptr", StrPtr(this.Text) + (second - 1) * 2, "UPtr", size * 2, "CDecl Int")
        plan := this.Pattern.Matcher
        if plan.Length == 3 {
            folds := Map()
            for chunk in plan[3] {
                Loop StrLen(chunk) // 12 {
                    offset := (A_Index - 1) * 12 + 1
                    folds[Integer("0x" . SubStr(chunk, offset, 6))] := Integer("0x" . SubStr(chunk, offset + 6, 6))
                }
            }
            plan.Push(folds)
        }
        folds := plan[4]
        while size > 0 {
            width := this.UnitWidth(first, 1)
            if width > size || width != this.UnitWidth(second, 1)
                return false
            a := this.Point(first, width), b := this.Point(second, width)
            if folds.Get(a, a) != folds.Get(b, b)
                return false
            first += width, second += width, size -= width
        }
        return true
    }

    Point(first, size) {
        point := this.Unit(first)
        return size == 1 ? point : 65536 + (point - 55296) * 1024 + this.Unit(first + 1) - 56320
    }

    Accept(ranges, point) {
        Loop ranges.Length // 2 {
            if point >= ranges[2 * A_Index - 1] && point <= ranges[2 * A_Index]
                return true
        }
        return false
    }

    Run(root, position, direction, &captures) {
        pending := [root]
        choices := []
        loop {
            if !pending.Length
                return position
            task := pending.Pop()
            switch task[1] {
            case "seq":
                parts := task[2]
                Loop parts.Length
                    pending.Push(parts[direction == 1 ? parts.Length + 1 - A_Index : A_Index])
                continue
            case "choice":
                parts := task[2]
                Loop parts.Length - 1 {
                    branch := pending.Clone()
                    branch.Push(parts[parts.Length + 1 - A_Index])
                    choices.Push([position, branch, captures.Clone()])
                }
                pending.Push(parts[1])
                continue
            case "capture":
                pending.Push(["save", Integer(task[2]), position], task[3])
                continue
            case "save":
                captures[task[2]] := [Min(position, task[3]), Abs(position - task[3])]
                continue
            case "assert":
                localCaptures := captures.Clone()
                found := this.Run(task[4], position, Integer(task[2]), &localCaptures)
                if task[3] ? !found : found {
                    if found
                        captures := localCaptures
                    continue
                }
            case "repeat":
                count := task.Length > 7 ? task[8] : 0
                if count == task[4]
                    continue
                next := task.Clone()
                if count
                    next[8] += 1
                else
                    next.Push(1)
                more := pending.Clone()
                more.Push(next)
                if count >= task[3]
                    more.Push(["progress", position])
                more.Push(task[2])
                fresh := captures.Clone()
                Loop Integer(task[7]) {
                    id := Integer(task[6]) + A_Index - 1
                    if fresh.Has(id)
                        fresh.Delete(id)
                }
                if count >= task[3] {
                    if !task[5] {
                        choices.Push([position, more, fresh])
                        continue
                    }
                    choices.Push([position, pending, captures])
                }
                pending := more
                captures := fresh
                continue
            case "progress":
                if position != task[2]
                    continue
            case "ref":
                id := Integer(task[2])
                if !captures.Has(id)
                    continue
                pair := captures[id]
                size := pair[2]
                first := direction == 1 ? position : position - size
                if first >= 1 && first + size <= this.Size + 1 &&
                    this.SameCapture(first, pair[1], size) {
                    position += direction * size
                    continue
                }
            case "start":
                if position == 1 || this.Pattern.Multiline && ts_runtime_lineTerminator(this.Unit(position - 1))
                    continue
            case "end":
                if position > this.Size || this.Pattern.Multiline && ts_runtime_lineTerminator(this.Unit(position))
                    continue
            case "unit":
                size := this.UnitWidth(position, direction)
                first := direction == 1 ? position : position - size
                if first >= 1 && first + size <= this.Size + 1 {
                    if this.Accept(task[2], this.Point(first, size)) {
                        position += direction * size
                        continue
                    }
                }
            }
            if !choices.Length
                return 0
            saved := choices.Pop()
            position := saved[1]
            pending := saved[2]
            captures := saved[3]
        }
    }
}`
