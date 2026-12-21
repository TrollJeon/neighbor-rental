import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import NewItemPage from '../../src/components/NewItemPage'
import {
  AuthContext,
  type AuthContextValue,
} from '../../src/contexts/authContextValue'
import { testSession } from '../fixtures/auth'
import {
  resetSupabaseMock,
  supabaseClientMock,
} from '../mocks/supabaseClient'

vi.mock('../../src/lib/supabseClient', async () => {
  const { supabaseClientMock: mock } = await import('../mocks/supabaseClient')
  return { supabaseClient: mock }
})

const guestAuth: AuthContextValue = {
  session: null,
  isLoading: false,
  sessionError: null,
  signOut: async () => null,
}

function renderRegistration(
  auth: AuthContextValue = { ...guestAuth, session: testSession },
  onItemCreated = vi.fn(),
) {
  return render(
    <AuthContext.Provider value={auth}>
      <MemoryRouter initialEntries={['/items/new']}>
        <NewItemPage onItemCreated={onItemCreated} />
      </MemoryRouter>
    </AuthContext.Provider>,
  )
}

async function fillRequiredFields(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByLabelText('물품명 필수'), '테스트 물품')
  await user.selectOptions(screen.getByLabelText('카테고리 필수'), 'TOOL')
  await user.selectOptions(screen.getByLabelText('물품 상태 필수'), '양호')
  await user.type(screen.getByLabelText('일일 요금 필수'), '1200')
  await user.type(screen.getByLabelText('상세 설명 필수'), '등록 테스트 설명')
}

function createFile(size = 10, type = 'image/png', name = 'item.png') {
  return new File([new Uint8Array(size)], name, { type })
}

function selectFile(file: File) {
  fireEvent.change(screen.getByLabelText(/물품 이미지/), {
    target: { files: [file] },
  })
}

function resetBrowserFileApis() {
  const NativeURL = globalThis.URL
  vi.stubGlobal('URL', Object.assign(class extends NativeURL {}, {
    createObjectURL: vi.fn(() => 'blob:preview'),
    revokeObjectURL: vi.fn(),
  }))
  vi.stubGlobal('crypto', {
    randomUUID: vi
      .fn()
      .mockReturnValueOnce('upload-uuid')
      .mockReturnValueOnce('item-uuid'),
  })
  vi.spyOn(Date, 'now').mockReturnValue(123456)
}

describe('물품 등록 화면', () => {
  beforeEach(() => {
    resetSupabaseMock()
    resetBrowserFileApis()
  })

  it('[CI-REG-001] 로딩/비로그인 상태에서는 등록을 차단하고 로그인 사용자에게 폼을 보여준다', () => {
    const loadingView = renderRegistration({
      ...guestAuth,
      isLoading: true,
    })
    expect(screen.getByRole('status')).toHaveTextContent(
      '로그인 상태를 확인하고 있습니다.',
    )
    loadingView.unmount()

    const guestView = renderRegistration(guestAuth)
    expect(screen.getByText('로그인 후 물품을 등록할 수 있습니다.')).toBeVisible()
    expect(screen.getByRole('link', { name: '로그인하기' })).toHaveAttribute(
      'href',
      '/login',
    )
    expect(screen.queryByLabelText('물품명 필수')).not.toBeInTheDocument()
    guestView.unmount()

    renderRegistration()
    expect(screen.getByLabelText('물품명 필수')).toBeInTheDocument()
  })

  it('[CI-REG-002] 필수값·가격·이미지 형식과 5MiB 경계를 검증한다', async () => {
    const user = userEvent.setup()
    renderRegistration()

    await user.click(screen.getByRole('button', { name: '등록하기' }))
    expect(screen.getByText('물품 이미지를 선택해 주세요.')).toBeVisible()
    expect(supabaseClientMock.storage.from).not.toHaveBeenCalled()

    const fileInput = screen.getByLabelText(/물품 이미지/)
    selectFile(createFile(10, 'text/plain', 'readme.txt'))
    expect(screen.getByText('이미지 파일만 선택할 수 있습니다.')).toBeVisible()
    expect(fileInput).toBeInTheDocument()

    selectFile(createFile(5 * 1024 * 1024 + 1))
    expect(
      screen.getByText('이미지는 5MB 이하의 파일만 선택할 수 있습니다.'),
    ).toBeVisible()

    selectFile(createFile(5 * 1024 * 1024))
    expect(screen.getByAltText('선택한 물품 미리보기')).toBeVisible()
    await fillRequiredFields(user)

    const price = screen.getByLabelText('일일 요금 필수')
    for (const invalidPrice of ['0', '-1000', '12.5']) {
      await user.clear(price)
      await user.type(price, invalidPrice)
      await user.click(screen.getByRole('button', { name: '등록하기' }))
      expect(
        screen.getAllByText('1원 이상의 정수를 입력해 주세요.').length,
      ).toBeGreaterThan(1)
    }
    expect(supabaseClientMock.storage.from).not.toHaveBeenCalled()
  })

  it('[CI-REG-003] 이미지를 Storage에 올리고 lab_items 행을 저장한다', async () => {
    const user = userEvent.setup()
    const onItemCreated = vi.fn()
    const upload = vi.fn().mockResolvedValue({ error: null })
    const getPublicUrl = vi.fn(() => ({
      data: { publicUrl: 'https://storage.example/item.png' },
    }))
    const remove = vi.fn().mockResolvedValue({ error: null })
    supabaseClientMock.storage.from.mockReturnValue({
      upload,
      getPublicUrl,
      remove,
    })
    const insert = vi.fn().mockResolvedValue({ error: null })
    supabaseClientMock.from.mockReturnValue({ insert })
    renderRegistration(undefined, onItemCreated)

    selectFile(createFile())
    await fillRequiredFields(user)
    await user.click(screen.getByRole('button', { name: '등록하기' }))

    await waitFor(() => expect(insert).toHaveBeenCalledOnce())
    expect(supabaseClientMock.storage.from).toHaveBeenCalledWith('rental-images')
    expect(supabaseClientMock.from).toHaveBeenCalledWith('lab_items')
    expect(upload).toHaveBeenCalledWith(
      'user-001/123456-upload-uuid.png',
      expect.any(File),
      expect.objectContaining({ contentType: 'image/png', upsert: false }),
    )
    expect(insert).toHaveBeenCalledWith(
      expect.objectContaining({
        owner_id: 'user-001',
        item_name: '테스트 물품',
        category: 'TOOL',
        condition: '양호',
        daily_price: 1200,
        description: '등록 테스트 설명',
        image_url: 'https://storage.example/item.png',
      }),
    )
    expect(getPublicUrl).toHaveBeenCalledWith(
      'user-001/123456-upload-uuid.png',
    )
    expect(onItemCreated).toHaveBeenCalledOnce()
  })

  it('[CI-REG-004] Storage 실패는 DB 저장을 막고 DB 실패는 업로드를 롤백한다', async () => {
    const user = userEvent.setup()
    vi.mocked(crypto.randomUUID)
      .mockReset()
      .mockReturnValueOnce('00000000-0000-4000-8000-000000000001')
      .mockReturnValueOnce('00000000-0000-4000-8000-000000000002')
      .mockReturnValueOnce('00000000-0000-4000-8000-000000000003')
    const uploadFailed = vi.fn().mockResolvedValue({
      error: new Error('upload failed'),
    })
    supabaseClientMock.storage.from.mockReturnValue({
      upload: uploadFailed,
      getPublicUrl: vi.fn(() => ({
        data: { publicUrl: 'https://storage.example/item.png' },
      })),
      remove: vi.fn(),
    })
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {})
    const insert = vi.fn().mockResolvedValue({
      error: new Error('database insert failed'),
    })
    supabaseClientMock.from.mockReturnValue({ insert })

    const firstView = renderRegistration()
    selectFile(createFile())
    await fillRequiredFields(user)
    await user.click(screen.getByRole('button', { name: '등록하기' }))
    expect(
      await screen.findByText(
        '이미지를 업로드하지 못했습니다. 파일과 저장소 권한을 확인해 주세요.',
      ),
    ).toBeVisible()
    expect(supabaseClientMock.from).not.toHaveBeenCalled()
    firstView.unmount()

    const upload = vi.fn().mockResolvedValue({ error: null })
    const remove = vi.fn().mockResolvedValue({ error: null })
    supabaseClientMock.storage.from.mockReturnValue({
      upload,
      getPublicUrl: vi.fn(() => ({
        data: { publicUrl: 'https://storage.example/item.png' },
      })),
      remove,
    })
    const secondView = renderRegistration()
    selectFile(createFile())
    await fillRequiredFields(user)
    await user.click(screen.getByRole('button', { name: '등록하기' }))

    expect(
      await screen.findByText(
        '물품 정보를 저장하지 못했습니다. 입력값과 권한을 확인해 주세요.',
      ),
    ).toBeVisible()
    expect(remove).toHaveBeenCalledWith([
      'user-001/123456-00000000-0000-4000-8000-000000000002.png',
    ])
    expect(consoleError).toHaveBeenCalled()
    secondView.unmount()
  })
})
