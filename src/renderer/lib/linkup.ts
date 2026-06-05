import axios from "axios"

const BASE_URL = 'https://api-COUNTRY_CODE.libreview.io/llu'

const getBaseUrl = (countryCode: string): string => {
  return BASE_URL.replace('COUNTRY_CODE', countryCode)
}

export const getAccountIdHash = async (userId: string): Promise<string> => {
  const data = new TextEncoder().encode(userId)
  const hashBuffer = await crypto.subtle.digest('SHA-256', data)
  return Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
}

type LoginAttemptRequest = {
  country: string
  username: string
  password: string
}

export type LoginResult = {
  token: string
  userId: string
  accountId: string
}

type GetGeneralRequest = {
  token: string
  country: string
  accountId?: string
}

const buildAuthHeaders = (token: string, accountId?: string) => {
  const headers: Record<string, string> = {
    "version": "4.16",
    "product": "llu.android",
    "Pragma": "no-cache",
    "Accept": "application/json, application/xml, multipart/form-data",
    "Authorization": `Bearer ${token}`,
  }

  if (accountId) {
    headers["Account-Id"] = accountId
  }

  return headers
}

export async function getAuthToken(request: LoginAttemptRequest): Promise<LoginResult|null> {
  try {
    const response = await axios({
      method: 'post',
      baseURL: getBaseUrl(request.country),
      url: '/auth/login',
      data: {
        email: request.username,
        password: request.password,
      },
      headers: {
        "product": "llu.android",
        "version": "4.16",
        "Pragma": "no-cache",
        "Cache-Control": "no-cache",
      }
    })

    const token = response.data?.data?.authTicket?.token
    const userId = response.data?.data?.user?.id

    if (!token || !userId) {
      console.log("Login response missing token or user id", response.data)
      return null
    }

    return {
      token,
      userId,
      accountId: await getAccountIdHash(userId),
    }
  } catch (error) {
    console.log("Unable to get the token: ", error)
  }

  return null
}

export async function getCGMData(request: GetGeneralRequest): Promise<string|null> {
  try {
    const baseURL = getBaseUrl(request.country)
    const headers = buildAuthHeaders(request.token, request.accountId)

    const connResponse = await axios({
      method: 'get',
      baseURL,
      headers,
      url: '/connections',
    })

    const patientId = connResponse.data?.data?.[0]?.patientId
    if (!patientId) {
      console.log("Unable to get the patient id", connResponse.data)
      return null
    }

    const graphResponse = await axios({
      method: 'get',
      baseURL,
      headers,
      url: `/connections/${patientId}/graph`,
    })

    console.log(graphResponse?.data?.data)

    return graphResponse?.data?.data?.connection
  } catch (error) {
    console.log("Unable to get CGM data: ", error)
  }

  return null
}

export async function getConnection(request: GetGeneralRequest): Promise<string|null> {
  try {
    const baseURL = getBaseUrl(request.country)
    const headers = buildAuthHeaders(request.token, request.accountId)

    const response = await axios({
      method: 'get',
      baseURL,
      headers,
      url: '/connections',
    })

    return response?.data?.data?.[0]
  } catch (error) {
    console.log("Unable to get connection: ", error)
  }

  return null
}
