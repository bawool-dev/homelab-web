package com.homelab.web.global.converter;

import com.fasterxml.jackson.core.type.TypeReference;
import com.homelab.web.domain.profile.dto.SkillGroupDto;
import jakarta.persistence.Converter;

import java.util.List;

@Converter
public class SkillGroupListConverter extends AbstractJsonListConverter<SkillGroupDto> {

    @Override
    protected TypeReference<List<SkillGroupDto>> typeReference() {
        return new TypeReference<>() {};
    }
}
