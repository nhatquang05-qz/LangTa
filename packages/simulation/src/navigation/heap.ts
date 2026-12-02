export class BinaryMinHeap<T> {
  private readonly items: T[] = []
  private readonly compare: (a: T, b: T) => number

  constructor(compare: (a: T, b: T) => number) {
    this.compare = compare
  }

  get size(): number {
    return this.items.length
  }

  push(item: T): void {
    this.items.push(item)
    this.siftUp(this.items.length - 1)
  }

  pop(): T | undefined {
    const len = this.items.length
    if (len === 0) return undefined
    const top = this.items[0]
    const last = this.items.pop()!
    if (len > 1) {
      this.items[0] = last
      this.siftDown(0)
    }
    return top
  }

  private siftUp(index: number): void {
    let i = index
    while (i > 0) {
      const parent = (i - 1) >> 1
      if (this.compare(this.items[i], this.items[parent]) >= 0) break
      const tmp = this.items[i]
      this.items[i] = this.items[parent]
      this.items[parent] = tmp
      i = parent
    }
  }

  private siftDown(index: number): void {
    let i = index
    const len = this.items.length
    while (true) {
      const left = (i << 1) + 1
      const right = left + 1
      let smallest = i
      if (
        left < len &&
        this.compare(this.items[left], this.items[smallest]) < 0
      ) {
        smallest = left
      }
      if (
        right < len &&
        this.compare(this.items[right], this.items[smallest]) < 0
      ) {
        smallest = right
      }
      if (smallest === i) break
      const tmp = this.items[i]
      this.items[i] = this.items[smallest]
      this.items[smallest] = tmp
      i = smallest
    }
  }
}
