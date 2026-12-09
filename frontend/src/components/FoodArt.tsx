type FoodArtProps = {
  id: string
  className?: string
}

export default function FoodArt({ id, className = '' }: FoodArtProps) {
  return (
    <div className={'food-art food-art-' + id + ' ' + className} aria-hidden="true">
      <svg viewBox="0 0 220 180" fill="none" xmlns="http://www.w3.org/2000/svg">
        <ellipse cx="110" cy="154" rx="80" ry="14" fill="#26313A" opacity=".08" />
        <circle cx="110" cy="84" r="73" fill="#FFF" />
        <circle cx="110" cy="84" r="64" fill="#F3F0E9" />
        {id === 'a' && <>
          <ellipse cx="82" cy="77" rx="36" ry="30" fill="#FFFDF6" />
          <path d="M96 58C111 38 143 43 158 62C172 80 154 108 131 114C107 119 92 102 92 86C92 76 93 65 96 58Z" fill="#D17B38" />
          <path d="M108 60C121 48 141 50 150 65M101 82C114 75 135 79 149 89" stroke="#F6B770" strokeWidth="6" strokeLinecap="round" />
          <ellipse cx="62" cy="101" rx="22" ry="11" fill="#59A977" transform="rotate(-25 62 101)" />
          <ellipse cx="75" cy="111" rx="20" ry="9" fill="#2E8D65" transform="rotate(18 75 111)" />
          <circle cx="56" cy="67" r="5" fill="#F5C85B" /><circle cx="69" cy="58" r="4" fill="#F5C85B" />
        </>}
        {id === 'b' && <>
          <circle cx="110" cy="84" r="58" fill="#D75F32" />
          <circle cx="110" cy="84" r="51" fill="#EA9352" />
          <path d="M68 76C83 61 101 61 119 74C132 84 147 80 158 69M64 92C82 106 105 90 121 95C136 100 150 98 161 88M73 113C90 102 106 111 120 108" stroke="#FFE6A5" strokeWidth="5" strokeLinecap="round" />
          <ellipse cx="91" cy="63" rx="20" ry="11" fill="#A85539" transform="rotate(-20 91 63)" />
          <ellipse cx="137" cy="107" rx="18" ry="10" fill="#A85539" transform="rotate(22 137 107)" />
          <path d="M130 55C143 44 152 46 153 59C146 69 136 68 130 55ZM67 98C58 90 59 83 68 78C77 83 78 91 67 98Z" fill="#359363" />
          <circle cx="119" cy="80" r="4" fill="#FCE7C8" />
        </>}
        {id === 'c' && <>
          <path d="M48 98C45 72 68 48 109 47C149 46 174 69 172 98L158 116H64L48 98Z" fill="#EAA44F" />
          <path d="M52 92C69 83 91 88 107 91C128 95 149 85 170 92L162 107C145 112 125 107 107 106C86 105 65 114 55 107L52 92Z" fill="#4A9E63" />
          <path d="M54 101C76 96 88 104 106 104C126 104 151 96 167 102" stroke="#CA4939" strokeWidth="10" strokeLinecap="round" />
          <path d="M52 112C79 107 94 115 111 115C135 115 154 108 167 112C163 129 143 138 110 138C78 138 60 130 52 112Z" fill="#D98C3B" />
          <path d="M71 63C92 54 130 55 149 68" stroke="#FFD88B" strokeWidth="7" strokeLinecap="round" />
          <ellipse cx="96" cy="69" rx="4" ry="2" fill="#FFF0C7" transform="rotate(-21 96 69)" />
          <ellipse cx="125" cy="68" rx="4" ry="2" fill="#FFF0C7" transform="rotate(18 125 68)" />
        </>}
        {id === 'd' && <>
          <circle cx="110" cy="84" r="58" fill="#C58957" />
          <circle cx="110" cy="84" r="51" fill="#E9BA83" />
          <path d="M64 86C77 68 91 76 104 86C120 98 130 79 154 75M73 105C89 92 101 100 111 106C127 117 143 106 157 96M91 58C103 51 112 59 117 66" stroke="#FFF2CE" strokeWidth="5" strokeLinecap="round" />
          <path d="M81 72C79 56 91 49 104 57C108 72 99 79 81 72ZM129 107C130 91 144 87 155 96C152 111 143 116 129 107Z" fill="#4D9E66" />
          <ellipse cx="126" cy="63" rx="18" ry="10" fill="#AF6744" transform="rotate(20 126 63)" />
          <ellipse cx="77" cy="100" rx="14" ry="8" fill="#AF6744" transform="rotate(-18 77 100)" />
          <circle cx="146" cy="85" r="4" fill="#D84A3B" />
        </>}
      </svg>
    </div>
  )
}

