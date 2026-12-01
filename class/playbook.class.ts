import { endpoint } from "@/config"
import axios from "axios"

export class PlayBook {
    public collections = async () => {
        let data = await axios.get(`${endpoint}/collections`)

        return data.data
    }

    public materials = async () => {
        let data = await axios.get(`${endpoint}/materials`)

        return data.data
    }

    public addbook = async (formData: any) => {
        let data = await axios.post(`${endpoint}/book`, formData)

        return data.data
    }

    public getBooks = async (params?: {
        page?: number
        limit?: number
        status?: string
        opac?: string
        search?: string
        searchField?: string
    }) => {
        let data = await axios.get(`${endpoint}/books`, {
            params,
        })

        return data.data
    }

    public login = async (student_id: string) => {
        let data = await axios.post(`${endpoint}/login`, {
            student_id: student_id
        })

        return data.data
    }

    public uploadImageToAI = async (file: File, sessionId: string, model?: string) => {

        let formData = new FormData()

        formData.append("image", file)
        formData.append("sessionId", sessionId)
        if (model) {
            formData.append("model", model)
        }

        let data = await axios.post(`${endpoint}/askai`, formData)

        return data.data
    }

    public getStats = async () => {
        let data = await axios.get(`${endpoint}/stats`)

        return data.data
    }

    public updateBookStatus = async (bibid: number | string, status: string) => {
        let token = typeof window !== "undefined" ? localStorage.getItem("token") : null
        let headers: any = {}
        if (token) {
            headers["Authorization"] = `Bearer ${token}`
        }
        let data = await axios.patch(`${endpoint}/book/${bibid}/status`, { status }, { headers })

        return data.data
    }

    public updateBook = async (bibid: number | string, bookData: any) => {
        let token = typeof window !== "undefined" ? localStorage.getItem("token") : null
        let headers: any = {}
        if (token) {
            headers["Authorization"] = `Bearer ${token}`
        }
        let data = await axios.put(`${endpoint}/book/${bibid}`, bookData, { headers })

        return data.data
    }

    public addBookCopy = async (bibid: number | string, copyData?: any) => {
        let token = typeof window !== "undefined" ? localStorage.getItem("token") : null
        let headers: any = {}
        if (token) {
            headers["Authorization"] = `Bearer ${token}`
        }
        let data = await axios.post(`${endpoint}/book/${bibid}/copy`, copyData || {}, { headers })

        return data.data
    }

    public updateBookCopy = async (
        bibid: number | string,
        copyid: number | string,
        copyData: { barcode_nmbr: string; copy_desc?: string }
    ) => {
        let token = typeof window !== "undefined" ? localStorage.getItem("token") : null
        let headers: any = {}
        if (token) {
            headers["Authorization"] = `Bearer ${token}`
        }
        let data = await axios.patch(`${endpoint}/book/${bibid}/copy/${copyid}`, copyData, { headers })

        return data.data
    }

    public checkBarcode = async (
        barcode: string,
        excludeBibid?: number | string,
        excludeCopyid?: number | string
    ) => {
        let data = await axios.get(`${endpoint}/book/check-barcode`, {
            params: {
                barcode,
                ...(excludeBibid !== undefined ? { excludeBibid } : {}),
                ...(excludeCopyid !== undefined ? { excludeCopyid } : {}),
            }
        })

        return data.data
    }

    public scanBarcodeImage = async (file: File, sessionId?: string, target?: string) => {
        let formData = new FormData()
        formData.append("image", file)
        if (sessionId) {
            formData.append("sessionId", sessionId)
        }
        if (target) {
            formData.append("target", target)
        }
        let data = await axios.post(`${endpoint}/scan-barcode`, formData)

        return data.data
    }

    public getBook = async (bibid: number | string) => {
        let data = await axios.get(`${endpoint}/book/${bibid}`)

        return data.data
    }

    public checkIsbn = async (isbn: string) => {
        let data = await axios.get(`${endpoint}/book/check-isbn`, {
            params: { isbn }
        })

        return data.data
    }

    public getHistory = async (userid?: number | string) => {
        let token = typeof window !== "undefined" ? localStorage.getItem("token") : null
        let headers: any = {}
        if (token) {
            headers["Authorization"] = `Bearer ${token}`
        }
        let data = await axios.get(`${endpoint}/history`, {
            params: userid ? { userid } : {},
            headers,
        })

        return data.data
    }

    public deleteBook = async (bibid: number | string) => {
        let token = typeof window !== "undefined" ? localStorage.getItem("token") : null
        let headers: any = {}
        if (token) {
            headers["Authorization"] = `Bearer ${token}`
        }
        let data = await axios.delete(`${endpoint}/book/${bibid}`, {
            headers,
        })

        return data.data
    }

    public deleteBookCopy = async (bibid: number | string, copyid: number | string) => {
        let token = typeof window !== "undefined" ? localStorage.getItem("token") : null
        let headers: any = {}
        if (token) {
            headers["Authorization"] = `Bearer ${token}`
        }
        let data = await axios.delete(`${endpoint}/book/${bibid}/copy/${copyid}`, {
            headers,
        })

        return data.data
    }

    public getMemberByBarcode = async (barcode: string) => {
        let token = typeof window !== "undefined" ? localStorage.getItem("token") : null
        let headers: any = {}
        if (token) {
            headers["Authorization"] = `Bearer ${token}`
        }
        let data = await axios.get(`${endpoint}/member/by-barcode`, {
            params: { barcode },
            headers,
        })

        return data.data
    }

    public borrowBook = async (payload: { mbrid: number; copyBarcode: string }) => {
        let token = typeof window !== "undefined" ? localStorage.getItem("token") : null
        let headers: any = {}
        if (token) {
            headers["Authorization"] = `Bearer ${token}`
        }
        let data = await axios.post(`${endpoint}/borrow`, payload, {
            headers,
        })

        return data.data
    }

    public lookupReturnBook = async (barcode: string) => {
        let token = typeof window !== "undefined" ? localStorage.getItem("token") : null
        let headers: any = {}
        if (token) {
            headers["Authorization"] = `Bearer ${token}`
        }
        let data = await axios.get(`${endpoint}/return/lookup`, {
            params: { barcode },
            headers,
        })

        return data.data
    }

    public returnBooks = async (barcodes: string[]) => {
        let token = typeof window !== "undefined" ? localStorage.getItem("token") : null
        let headers: any = {}
        if (token) {
            headers["Authorization"] = `Bearer ${token}`
        }
        let data = await axios.post(`${endpoint}/return`, { barcodes }, {
            headers,
        })

        return data.data
    }
}

